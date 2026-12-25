import type { TrainerAttempt } from '../domain/models'
import { caseLabel, listed, sentence } from './caseNames'
import { LOOK_ID, type CoachData } from './compose'
import { leakQueue } from './leaks'
import { CLEAN_IN_A_ROW, CLOSED_LEVEL, caseProgress, dayOf, provenInSolves } from './mastery'
import type { RepResult } from './run/engine'
import { cleanToPass, skillProgress, type SkillId } from './skills'

export type PracticeDay = { at: number; label: string; done: boolean; today: boolean }
export type BoardEntry = { caseId: string; label: string; state: 'closed' | 'sticking' | 'open'; note: string }

const coached = (attempts: TrainerAttempt[]) => attempts.filter((attempt) => attempt.sessionId.startsWith('coach-') && attempt.recordedAt !== undefined)

export function practiceWeek(attempts: TrainerAttempt[], now = Date.now()): PracticeDay[] {
  const days = new Set(coached(attempts).map((attempt) => dayOf(attempt.recordedAt!)))
  const today = new Date(dayOf(now))
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + index)
    return { at: date.getTime(), label: date.toLocaleDateString('en-US', { weekday: 'short' }), done: days.has(date.getTime()), today: index === 6 }
  })
}

export function daysSincePractice(attempts: TrainerAttempt[], now = Date.now()) {
  const last = coached(attempts).reduce((latest, attempt) => Math.max(latest, attempt.recordedAt!), 0)
  return last ? Math.round((dayOf(now) - dayOf(last)) / 86_400_000) : undefined
}

const dueNote = (dueAt: number, now: number) => {
  const days = Math.round((dueAt - dayOf(now)) / 86_400_000)
  if (days <= 0) return 'Back today'
  return days === 1 ? 'Back tomorrow' : `Back in ${days} days`
}

export function caseBoard(data: CoachData, now = Date.now()): BoardEntry[] {
  const progress = caseProgress(data.attempts)
  const proven = provenInSolves(progress, data.solves, data.stages)
  const order = { sticking: 0, open: 1, closed: 2 }
  return [...progress.values()].map((entry): BoardEntry => {
    const label = sentence(caseLabel(entry.caseId))
    if (entry.level >= CLOSED_LEVEL) return { caseId: entry.caseId, label, state: 'closed', note: proven.has(entry.caseId) ? 'Holds up in solves' : 'Closed' }
    if (entry.level > 0) return { caseId: entry.caseId, label, state: 'sticking', note: dueNote(entry.dueAt, now) }
    return { caseId: entry.caseId, label, state: 'open', note: entry.brokeLast ? 'Still breaks' : 'Needs three in a row' }
  }).sort((left, right) => order[left.state] - order[right.state])
}

export const casesWaiting = (data: CoachData) => {
  const known = caseProgress(data.attempts)
  return leakQueue(data.solves, data.stages).filter((leak) => !known.has(leak.caseId))
}

export function openingLine(data: Pick<CoachData, 'attempts'> & Partial<Pick<CoachData, 'solves' | 'stages'>>, done: boolean, now = Date.now()) {
  if (done) return 'Done for today. One more round is a bonus.'
  const since = daysSincePractice(data.attempts, now)
  if (since === undefined) return data.solves?.length ? 'Start with the stops between pairs.' : 'Your first session.'
  if (since === 0) return 'You have warmed up. Now the session.'
  if (since === 1) return 'You practised yesterday. Today carries on from there.'
  return since > 6 ? 'It has been a while. Take the short one, nothing was lost.' : 'Pick up where you stopped.'
}

export type SessionChange = { good: boolean; text: string }

export function sessionChanges(before: TrainerAttempt[], after: TrainerAttempt[], results: RepResult[]): SessionChange[] {
  const changes: SessionChange[] = []
  for (const skill of ['flow', 'cross'] as SkillId[]) {
    const mine = results.filter((result) => result.caseId.startsWith(`coach:${skill}-`))
    if (!mine.length) continue
    const was = skillProgress(skill, before)
    const now = skillProgress(skill, after)
    if (now.finished && !was.finished) changes.push({ good: true, text: `${was.rung.title}: done. That was the last step.` })
    else if (now.index > was.index) changes.push({ good: true, text: `You moved up. Next: ${now.rung.title.toLowerCase()}.` })
    else {
      const clean = mine.filter((result) => result.clean).length
      const left = now.finished ? 0 : cleanToPass(now.recent)
      changes.push({ good: clean * 2 >= mine.length, text: `${now.rung.title}: ${clean} of ${mine.length} clean.${left ? ` ${left} more clean ${left === 1 ? 'one' : 'ones'} to move up.` : ''}` })
    }
  }
  const drilled = [...new Set(results.filter((result) => !result.caseId.startsWith('coach:')).map((result) => result.caseId))]
  if (drilled.length) {
    const was = caseProgress(before)
    const now = caseProgress(after)
    const closed = drilled.filter((id) => (now.get(id)?.level ?? 0) >= CLOSED_LEVEL && (was.get(id)?.level ?? 0) < CLOSED_LEVEL)
    const held = drilled.filter((id) => !closed.includes(id) && longestCleanRun(results, id) >= CLEAN_IN_A_ROW)
    const rest = drilled.filter((id) => !closed.includes(id) && !held.includes(id))
    const broke = rest.filter((id) => results.some((result) => result.caseId === id && result.stops > 0))
    const whole = rest.filter((id) => !broke.includes(id))
    if (closed.length) changes.push({ good: true, text: `${sentence(listed(closed.map((id) => caseLabel(id))))}: closed.` })
    if (held.length) changes.push({ good: true, text: `${sentence(listed(held.map((id) => caseLabel(id))))} held together ${CLEAN_IN_A_ROW} times in a row. Coming back later to see if it stuck.` })
    if (broke.length) changes.push({ good: false, text: `${sentence(listed(broke.map((id) => caseLabel(id))))} still ${broke.length > 1 ? 'break' : 'breaks'}. Same again next time, slower.` })
    const notYet = `in one piece, but not yet ${CLEAN_IN_A_ROW} times in a row.`
    const said = new Map<string, string[]>()
    for (const id of whole) {
      const own = results.filter((result) => result.caseId === id)
      const goal = own.find((result) => result.goal)?.goal
      const text = goal === 'pace' ? (own.some((result) => result.clean) ? `quicker some of the time, not yet ${CLEAN_IN_A_ROW} times in a row.` : 'in one piece, not quicker yet. Push again next time.')
        : goal === 'short' && own.some((result) => !result.clean) ? 'still the long way sometimes. The short one again next time.' : notYet
      said.set(text, [...(said.get(text) ?? []), id])
    }
    for (const [text, ids] of said) changes.push({ good: text === notYet || text.startsWith('quicker'), text: `${sentence(listed(ids.map((id) => caseLabel(id))))}: ${text}` })
  }
  const looks = results.filter((result) => result.caseId.startsWith(LOOK_ID))
  if (looks.length) {
    const straight = looks.filter((result) => result.clean).length
    const missed = [...new Set(looks.filter((result) => !result.clean).map((result) => caseLabel(result.caseId.slice(LOOK_ID.length))))]
    changes.push({ good: straight * 2 >= looks.length, text: `You went straight in on ${straight} of ${looks.length}.${missed.length ? ` ${sentence(listed(missed))} ${missed.length > 1 ? 'come' : 'comes'} back next time.` : ''}` })
  }
  const solves = results.filter((result) => result.solveId)
  if (solves.length) {
    const clean = solves.filter((result) => result.clean).length
    changes.push({ good: clean > 0, text: clean ? `The rule held in ${clean} of ${solves.length} real solves.` : 'The rule did not show up in the real solves yet. It takes a few sessions.' })
  }
  return changes
}

function longestCleanRun(results: RepResult[], caseId: string) {
  let best = 0
  let run = 0
  for (const result of results) {
    if (result.caseId !== caseId) continue
    run = result.clean ? run + 1 : 0
    best = Math.max(best, run)
  }
  return best
}
