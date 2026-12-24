import type { SolveRecord, StageRecord, TrainerAttempt } from '../domain/models'
import { caseLabel, listed, sentence } from './caseNames'
import { leakQueue, leakReason, type Leak } from './leaks'
import { CLOSED_LEVEL, caseProgress, dayOf, type CaseProgress } from './mastery'
import { skillProgress, type Rung, type SkillId, type SkillProgress } from './skills'

export type SessionSize = 'short' | 'full' | 'spot'

export type Block =
  | { id: string; kind: 'skill'; rung: Rung; reps: number; title: string; why: string; rule: string }
  | { id: string; kind: 'cases'; caseIds: string[]; reps: number; title: string; why: string; rule: string }
  | { id: string; kind: 'solves'; reps: number; focus: SkillId; title: string; why: string; rule: string }

export type SessionPlan = { size: SessionSize; focus: SkillId; headline: string; blocks: Block[]; minutes: number }

export type CoachData = { solves: SolveRecord[]; stages: StageRecord[]; attempts: TrainerAttempt[] }

const SECONDS = { skill: 35, cases: 15, solves: 60 }
const SPOT_REPS = 5
const SIZES = {
  short: { focus: 6, other: 0, cases: 2, perCase: 3, solves: 5 },
  full: { focus: 10, other: 6, cases: 3, perCase: 4, solves: 5 }
}

const WHY: Record<SkillId, string> = {
  cross: 'You start turning before the cross is fully planned, then hesitate in the middle.',
  flow: 'You solve a pair, stop, look for the next one, then go. Most of your solves have at least two of those stops.'
}

const SOLVE_RULE: Record<SkillId, string> = {
  cross: 'One rule: do not start until the whole cross is planned.',
  flow: 'One rule: look for the next pair before the last one is in.'
}

export function pickFocus(cross: SkillProgress, flow: SkillProgress): SkillId {
  if (cross.finished !== flow.finished) return cross.finished ? 'flow' : 'cross'
  return (cross.lastAt ?? 0) < (flow.lastAt ?? 0) ? 'cross' : 'flow'
}

type PickedCase = { caseId: string; leak?: Leak; back: boolean }

function pickCases(leaks: Leak[], progress: Map<string, CaseProgress>, count: number, now: number): PickedCase[] {
  const today = dayOf(now)
  const due = [...progress.values()].filter((entry) => entry.level > 0 && entry.dueAt <= today).sort((left, right) => left.dueAt - right.dueAt)
  const picked: PickedCase[] = due.slice(0, Math.max(1, Math.floor(count / 2))).map((entry) => ({ caseId: entry.caseId, leak: leaks.find((leak) => leak.caseId === entry.caseId), back: true }))
  const taken = new Set(picked.map((entry) => entry.caseId))
  const open = leaks.filter((leak) => {
    if (taken.has(leak.caseId)) return false
    const known = progress.get(leak.caseId)
    return !known || known.level === 0 || (known.level < CLOSED_LEVEL && known.dueAt <= today)
  })
  const usedSets = new Map<string, number>()
  while (picked.length < count && open.length) {
    const least = Math.min(...open.map((leak) => usedSets.get(leak.set) ?? 0))
    const [leak] = open.splice(open.findIndex((entry) => (usedSets.get(entry.set) ?? 0) === least), 1)
    usedSets.set(leak.set, (usedSets.get(leak.set) ?? 0) + 1)
    picked.push({ caseId: leak.caseId, leak, back: false })
  }
  return picked
}

function caseSequence(caseIds: string[], perCase: number) {
  const first = caseIds.flatMap((id) => Array.from({ length: Math.min(2, perCase) }, () => id))
  const rest = Array.from({ length: Math.max(0, perCase - 2) }, () => caseIds).flat()
  return [...first, ...rest]
}

function skillBlock(progress: SkillProgress, reps: number): Block {
  const { rung } = progress
  return { id: rung.id, kind: 'skill', rung, reps, title: rung.title, why: WHY[progress.skill], rule: rung.rule }
}

function caseWhy(picked: PickedCase[]) {
  const label = (entry: PickedCase) => caseLabel(entry.caseId, entry.leak?.name)
  const back = picked.filter((entry) => entry.back).map(label)
  const reasons = new Map<Leak['kind'], string[]>()
  for (const entry of picked) {
    if (entry.back) continue
    const reason = entry.leak?.kind ?? 'stops'
    reasons.set(reason, [...(reasons.get(reason) ?? []), label(entry)])
  }
  return [
    back.length ? `${sentence(listed(back))} ${new Set(back).size > 1 ? 'are' : 'is'} back to see if it stuck.` : '',
    ...[...reasons].map(([reason, names]) => {
      const text = leakReason[reason](new Set(names).size > 1 ? 'them' : 'it')
      return reasons.size === 1 && !back.length ? `${sentence(text)}.` : `${sentence(listed(names))}: ${text}.`
    })
  ].filter(Boolean).join(' ')
}

const caseBlock = (picked: PickedCase[], perCase: number, why = caseWhy(picked)): Block => {
  const caseIds = caseSequence(picked.map((entry) => entry.caseId), perCase)
  return {
    id: 'cases', kind: 'cases', caseIds, reps: caseIds.length, why,
    title: sentence(listed(picked.map((entry) => caseLabel(entry.caseId, entry.leak?.name)))),
    rule: 'Same solution every time, in one piece. Slow down until it does not stop.'
  }
}

const minutesOf = (blocks: Block[]) => Math.round(blocks.reduce((total, block) => total + block.reps * SECONDS[block.kind], 0) / 60)

export type SpotTarget = { caseId: string } | { skill: SkillId }

export function composeSpot(data: Pick<CoachData, 'attempts'>, target: SpotTarget): SessionPlan {
  const flow = skillProgress('flow', data.attempts)
  const skill = 'skill' in target ? skillProgress(target.skill, data.attempts) : undefined
  const block = skill
    ? { ...skillBlock(skill, SPOT_REPS), why: 'Straight from your last solve.' }
    : caseBlock([{ caseId: (target as { caseId: string }).caseId, back: false }], SPOT_REPS, 'It broke in your last solve.')
  return { size: 'spot', focus: skill?.skill ?? flow.skill, headline: block.title, blocks: [block], minutes: Math.max(1, minutesOf([block])) }
}

export function composeSession(data: CoachData, size: Exclude<SessionSize, 'spot'>, now = Date.now()): SessionPlan {
  const shape = SIZES[size]
  const cross = skillProgress('cross', data.attempts)
  const flow = skillProgress('flow', data.attempts)
  const focus = pickFocus(cross, flow)
  const main = focus === 'cross' ? cross : flow
  const other = focus === 'cross' ? flow : cross
  const picked = pickCases(leakQueue(data.solves, data.stages), caseProgress(data.attempts), shape.cases, now)
  const blocks: Block[] = [skillBlock(main, shape.focus)]
  if (shape.other) blocks.push(skillBlock(other, shape.other))
  if (picked.length) blocks.push(caseBlock(picked, shape.perCase))
  blocks.push({ id: 'solves', kind: 'solves', reps: shape.solves, focus, title: `${shape.solves} real solves`, why: 'This is where the drills have to show up.', rule: SOLVE_RULE[focus] })
  return { size, focus, blocks, minutes: minutesOf(blocks), headline: main.rung.title }
}
