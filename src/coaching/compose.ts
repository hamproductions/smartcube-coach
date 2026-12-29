import type { SolveRecord, StageRecord, TrainerAttempt } from '../domain/models'
import { caseLabel, listed, sentence } from './caseNames'
import { isSlow, readPace, type PaceBook } from './form'
import { begunLeaks, leakQueue, reasonOf, slowToSee, type Leak } from './leaks'
import { CLOSED_LEVEL, caseProgress, dayOf, type CaseProgress } from './mastery'
import { readSolve } from './reading'
import { readRoad, type Lever } from './road'
import type { Focus } from './round'
import { RUNGS, skillProgress, type Rung, type SkillId, type SkillProgress } from './skills'

export type CaseGoal = 'whole' | 'pace' | 'short'

export type SessionSize = 'short' | 'full' | 'spot'

export type Block =
  | { id: string; kind: 'skill'; rung: Rung; reps: number; title: string; why: string; rule: string }
  | { id: string; kind: 'cases'; caseIds: string[]; goals?: Record<string, CaseGoal>; reps: number; title: string; why: string; rule: string }
  | { id: string; kind: 'look'; caseIds: string[]; reps: number; title: string; why: string; rule: string }
  | { id: string; kind: 'solves'; reps: number; focus: SkillId; title: string; why: string; rule: string }

export type SessionPlan = { size: SessionSize; focus: SkillId; headline: string; blocks: Block[]; minutes: number; lever?: Lever; /** What the drill is for, when it came out of five solves. The next five are compared with it. */ reason?: Omit<Focus, 'at'> }

export type CoachData = { solves: SolveRecord[]; stages: StageRecord[]; attempts: TrainerAttempt[] }

const SECONDS = { skill: 35, cases: 15, look: 15, solves: 60 }
const SPOT_REPS = 5
const NOTHING = { solves: [], stages: [] }
const LOOK_REPS = 8
const SIZES = {
  short: { focus: 5, other: 0, cases: 2, perCase: 3, look: 5, solves: 4 },
  full: { focus: 8, other: 5, cases: 3, perCase: 3, look: 8, solves: 5 }
}

const HABIT: Record<SkillId, { shown: string; plain: string }> = {
  cross: { shown: 'Your crosses often stop in the middle, because the plan ran out.', plain: 'Plan the whole cross first, then turn it without stopping.' },
  flow: { shown: 'In most of your solves you stop at least twice to look for the next pair.', plain: 'Find the next pair while your hands finish the one before it.' }
}

const HABIT_SAMPLE = 100
const HABIT_ENOUGH = 12

/** Says "you do this" only when the solver's own recent solves show it. */
export function habitWhy(skill: SkillId, { solves, stages }: Pick<CoachData, 'solves' | 'stages'>) {
  const recent = [...solves].filter((solve) => solve.penalty !== 'dnf' && solve.moveOffsetsMs?.length).sort((left, right) => right.endedAt - left.endedAt).slice(0, HABIT_SAMPLE)
  const own = new Map(recent.map((solve) => [solve.id, [] as StageRecord[]]))
  for (const stage of stages) own.get(stage.solveId)?.push(stage)
  const readings = recent.flatMap((solve) => readSolve(solve, own.get(solve.id)!) ?? [])
  const showing = readings.filter((reading) => (skill === 'cross' ? reading.crossStops > 0 : reading.pairStops.length > 1)).length
  return readings.length >= HABIT_ENOUGH && showing * 2 > readings.length ? HABIT[skill].shown : HABIT[skill].plain
}

const SOLVE_RULE: Record<SkillId, string> = {
  cross: 'One rule: do not start until the whole cross is planned.',
  flow: 'One rule: look for the next pair before the last one is in.'
}

export function pickFocus(cross: SkillProgress, flow: SkillProgress, lever?: Lever): SkillId {
  if (lever === 'turns' && !cross.finished) return 'cross'
  if (cross.finished !== flow.finished) return cross.finished ? 'flow' : 'cross'
  return (cross.lastAt ?? 0) < (flow.lastAt ?? 0) ? 'cross' : 'flow'
}

type PickedCase = { caseId: string; leak?: Leak; back: boolean }

const LEVER_KIND: Record<Lever, Leak['kind']> = { pauses: 'stops', turns: 'long', pace: 'slow' }
/** Two algorithms where one is enough cost more turns than any long pair. */
const helps = (leak: Leak, lever: Lever) => (leak.isTwoSteps ? lever === 'turns' : leak.kind === LEVER_KIND[lever])

function pickCases(leaks: Leak[], progress: Map<string, CaseProgress>, count: number, now: number, lever?: Lever): PickedCase[] {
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
  const take = (index: number) => {
    const [leak] = open.splice(index, 1)
    usedSets.set(leak.set, (usedSets.get(leak.set) ?? 0) + 1)
    picked.push({ caseId: leak.caseId, leak, back: false })
  }
  const wanted = lever ? open.findIndex((leak) => helps(leak, lever)) : -1
  if (wanted >= 0 && picked.length < count) take(wanted)
  while (picked.length < count && open.length) {
    const least = Math.min(...open.map((leak) => usedSets.get(leak.set) ?? 0))
    take(open.findIndex((entry) => (usedSets.get(entry.set) ?? 0) === least))
  }
  return picked
}

function caseSequence(caseIds: string[], perCase: number) {
  const first = caseIds.flatMap((id) => Array.from({ length: Math.min(2, perCase) }, () => id))
  const rest = Array.from({ length: Math.max(0, perCase - 2) }, () => caseIds).flat()
  return [...first, ...rest]
}

function skillBlock(progress: SkillProgress, reps: number, data: Pick<CoachData, 'solves' | 'stages'>): Block {
  const { rung } = progress
  return { id: rung.id, kind: 'skill', rung, reps, title: rung.title, why: habitWhy(progress.skill, data), rule: rung.rule }
}

function caseWhy(picked: PickedCase[]) {
  const label = (entry: PickedCase) => caseLabel(entry.caseId, entry.leak?.name)
  const back = picked.filter((entry) => entry.back).map(label)
  const reasons = new Map<string, { leak: Leak; names: string[] }>()
  const starters = picked.filter((entry) => !entry.back && !entry.leak?.measured).map(label)
  for (const entry of picked) {
    if (entry.back || !entry.leak?.measured) continue
    const reason = reasonOf(entry.leak, 'it')
    reasons.set(reason, { leak: entry.leak, names: [...(reasons.get(reason)?.names ?? []), label(entry)] })
  }
  return [
    back.length ? `${sentence(listed(back))} ${new Set(back).size > 1 ? 'are' : 'is'} back to see if it stuck.` : '',
    starters.length ? `${sentence(listed(starters))}: ${['one', 'two', 'three'][new Set(starters).size - 1] ?? 'some'} to start with. More of your own solves will show which ones cost you time.` : '',
    ...[...reasons.values()].map(({ leak, names }) => {
      const text = reasonOf(leak, new Set(names).size > 1 ? 'them' : 'it')
      return reasons.size === 1 && !back.length && !starters.length ? `${sentence(text)}.` : `${sentence(listed(names))}: ${text}.`
    })
  ].filter(Boolean).join(' ')
}

/** First in one piece, then quicker. A pair with a known short answer is about using that answer. */
function goalFor(entry: PickedCase, progress: Map<string, CaseProgress>, pace: PaceBook): CaseGoal {
  if (entry.leak?.isTwoSteps) return 'whole'
  if (entry.leak?.kind === 'long') return 'short'
  if (entry.leak?.kind === 'slow') return 'pace'
  return (progress.get(entry.caseId)?.level ?? 0) > 0 && isSlow(pace, entry.caseId) ? 'pace' : 'whole'
}

const CASE_RULE: Record<CaseGoal, string> = {
  whole: 'Same solution every time, in one piece. Slow down until it does not stop.',
  pace: 'You already have it in one piece. Now quicker than usual, every time.',
  short: 'Use the one on screen, every time. One pair, one solution.'
}

const caseBlock = (picked: PickedCase[], perCase: number, goals: Record<string, CaseGoal>, why = caseWhy(picked)): Block => {
  const caseIds = caseSequence(picked.map((entry) => entry.caseId), perCase)
  return {
    id: 'cases', kind: 'cases', caseIds, goals, reps: caseIds.length, why,
    title: sentence(listed(picked.map((entry) => caseLabel(entry.caseId, entry.leak?.name)))),
    rule: CASE_RULE[goals[picked[0].caseId] ?? 'whole']
  }
}

const LOOK_REST = 3 * 86_400_000
export const LOOK_ID = 'coach:look:'

function lookBlock(leaks: Leak[], attempts: TrainerAttempt[], count: number, now: number): Block {
  const seenWell = new Set<string>()
  for (const attempt of [...attempts].sort((left, right) => (left.recordedAt ?? 0) - (right.recordedAt ?? 0))) {
    if (!attempt.caseId.startsWith(LOOK_ID)) continue
    const caseId = attempt.caseId.slice(LOOK_ID.length)
    if (attempt.clean && now - (attempt.recordedAt ?? 0) < LOOK_REST) seenWell.add(caseId)
    else seenWell.delete(caseId)
  }
  const all = slowToSee(leaks)
  const caseIds = [...all.filter((id) => !seenWell.has(id)), ...all.filter((id) => seenWell.has(id))].slice(0, count)
  const day = dayOf(now) / 86_400_000
  const mixed = caseIds.map((id, index) => ({ id, at: ((index + 1) * 7919 + day * 104729) % 9973 })).sort((left, right) => left.at - right.at).map((entry) => entry.id)
  return {
    id: 'look', kind: 'look', caseIds: mixed, reps: mixed.length, title: 'Spot it and go',
    why: leaks.some((leak) => leak.seeCostMs > 0) ? 'These take you longest to recognise. You are not told which one is coming.' : 'You are not told which one is coming.',
    rule: 'See it, then start. Do not turn the top layer to check.'
  }
}

const minutesOf = (blocks: Block[]) => Math.round(blocks.reduce((total, block) => total + block.reps * SECONDS[block.kind], 0) / 60)

export type SpotTarget = { caseId: string; goal?: CaseGoal } | { skill: SkillId; from?: string } | { lever: Lever } | { look: true } | { inside: true }

const spot = (block: Block, focus: SkillId): SessionPlan => ({ size: 'spot', focus, headline: block.title, blocks: [block], minutes: Math.max(1, minutesOf([block])) })

/** The step the solver is on. `from` is the step that practises exactly what went wrong: never below it, and exactly it for the first pair. */
function stepFor({ skill, from }: { skill: SkillId; from?: string }, attempts: TrainerAttempt[]): SkillProgress {
  const progress = skillProgress(skill, attempts)
  const at = RUNGS[skill].findIndex((rung) => rung.id === from)
  return at < 0 || (progress.index >= at && at > 0) ? progress : { ...progress, rung: RUNGS[skill][at] }
}

export function composeSpot(data: Pick<CoachData, 'attempts'> & Partial<CoachData>, target: SpotTarget): SessionPlan {
  const flow = skillProgress('flow', data.attempts)
  if ('lever' in target) return leverSpot({ solves: [], stages: [], ...data }, target.lever)
  if ('inside' in target) return spot(caseBlock(...repeated(data, (leak) => leak.set === 'F2L' && leak.kind === 'stops', 'whole')), flow.skill)
  if ('look' in target) return spot(lookBlock(leakQueue(data.solves ?? [], data.stages ?? []), data.attempts, LOOK_REPS, Date.now()), flow.skill)
  if ('skill' in target) return spot({ ...skillBlock(stepFor(target, data.attempts), SPOT_REPS, NOTHING), why: 'Straight from your last solves.' }, target.skill)
  return spot(caseBlock([{ caseId: target.caseId, back: false }], SPOT_REPS, { [target.caseId]: target.goal ?? 'whole' }, 'From your last solves.'), flow.skill)
}

/** Asked for again on the same day, a drill repeats the two cases that rested longest instead of turning into another drill. */
function repeated(data: Pick<CoachData, 'attempts'> & Partial<CoachData>, wanted: (leak: Leak) => boolean, goal: CaseGoal): Parameters<typeof caseBlock> {
  const progress = caseProgress(data.attempts)
  const rested = (leak: Leak) => progress.get(leak.caseId)?.lastAt ?? 0
  const picked = leakQueue(data.solves ?? [], data.stages ?? []).filter(wanted).sort((left, right) => rested(left) - rested(right)).slice(0, 2).map((leak) => ({ caseId: leak.caseId, leak, back: false }))
  return [picked, 3, Object.fromEntries(picked.map((entry) => [entry.caseId, goal]))]
}

function leverSpot(data: CoachData, lever: Lever): SessionPlan {
  const cross = skillProgress('cross', data.attempts)
  const flow = skillProgress('flow', data.attempts)
  if (lever === 'pauses') return spot(skillBlock(flow.finished ? cross : flow, SPOT_REPS, data), flow.skill)
  const leaks = leakQueue(data.solves, data.stages)
  const wanted = leaks.filter((leak) => helps(leak, lever))
  const progress = new Map([...caseProgress(data.attempts)].filter(([caseId]) => wanted.some((leak) => leak.caseId === caseId)))
  const picked = pickCases(wanted, progress, 2, Date.now())
  const goalOf = (leak?: Leak): CaseGoal => (leak?.isTwoSteps ? 'whole' : lever === 'turns' ? 'short' : 'pace')
  if (!picked.length && lever === 'turns') return spot(caseBlock(...repeated(data, (leak) => leak.kind === 'long', 'short')), flow.skill)
  if (!picked.length) return spot(skillBlock(cross, SPOT_REPS, data), cross.skill)
  return spot(caseBlock(picked, picked.length > 1 ? 3 : SPOT_REPS, Object.fromEntries(picked.map((entry) => [entry.caseId, goalOf(entry.leak)]))), flow.skill)
}

export function composeSession(data: CoachData, size: Exclude<SessionSize, 'spot'>, now = Date.now()): SessionPlan {
  const shape = SIZES[size]
  const cross = skillProgress('cross', data.attempts)
  const flow = skillProgress('flow', data.attempts)
  const lever = readRoad(data.solves)?.lever
  const focus = pickFocus(cross, flow, lever)
  const main = focus === 'cross' ? cross : flow
  const other = focus === 'cross' ? flow : cross
  const progress = caseProgress(data.attempts)
  const known = leakQueue(data.solves, data.stages)
  const leaks = [...begunLeaks(known, [...progress.values()].filter(({ level }) => level === 0).map(({ caseId }) => caseId)), ...known]
  const pace = readPace(data.solves, data.stages)
  const picked = pickCases(leaks, progress, shape.cases, now, lever)
  const goals = Object.fromEntries(picked.map((entry) => [entry.caseId, goalFor(entry, progress, pace)]))
  const blocks: Block[] = [skillBlock(main, shape.focus, data)]
  if (shape.other) blocks.push(skillBlock(other, shape.other, data))
  if (picked.length) blocks.push(caseBlock(picked, shape.perCase, goals))
  blocks.push(lookBlock(leaks, data.attempts, shape.look, now))
  blocks.push({ id: 'solves', kind: 'solves', reps: shape.solves, focus, title: `${shape.solves} real solves`, why: 'To see whether the drills hold up when you solve for real.', rule: SOLVE_RULE[focus] })
  return { size, focus, blocks, minutes: minutesOf(blocks), headline: main.rung.title, lever }
}
