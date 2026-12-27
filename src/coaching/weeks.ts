import type { SolveRecord, StageRecord, TrainerAttempt } from '../domain/models'
import { LOOK_ID } from './compose'
import { dayOf } from './mastery'
import { LOSS_KINDS, goodLevel, shows, solveCosts, stagesBySolve, type LossKind, type SolveCosts } from './round'
import { RUNGS } from './skills'

const DAY = 86_400_000
const SOLVES = 100
const LEAST_DAYS = 7
const DRILL_DAYS = 3
const DRILL_DAYS_FOR_NO = 5
const REPS_A_DAY = 3
const REST = 21 * DAY
const BASELINE = 1000
/**
 * Tried on 99 days of a real history in which nothing was drilled: with these two, chance and getting better
 * anyway pass for a drill that helped on 2 of 100 days at most. Without the second one it was up to 37.
 */
const SURE = 2.5
const MORE_THAN_THE_REST = 0.15

type Habit = Exclude<LossKind, 'case' | 'long'>
const HABITS: Record<Habit, { name: string; other: { trainer: string; name: string } }> = {
  cross: { name: 'stopping in the cross', other: { trainer: 'cross-plan', name: 'Plan the cross' } },
  first: { name: 'the stop after the cross', other: { trainer: 'cross-goal', name: 'Cross to pairs' } },
  pairs: { name: 'the wait between pairs', other: { trainer: 'pacer', name: 'Turn pacer' } },
  inside: { name: 'stopping inside a pair', other: { trainer: 'f2l-cube', name: 'F2L on the cube' } },
  look: { name: 'the wait before the last layer', other: { trainer: 'cases', name: 'Algorithm cases' } }
}

export type Weeks = {
  kind: Habit
  /** `better` is when everything got better, so nobody can say that it was the drill. */
  outcome: 'helped' | 'better' | 'same'
  text: string
  /** Another exercise for the same thing, when the drill changed nothing. */
  other?: string
}

function habitOf(attempt: TrainerAttempt): Habit | undefined {
  if (!attempt.sessionId.startsWith('coach-') || attempt.recordedAt === undefined) return undefined
  if (attempt.caseId.startsWith(LOOK_ID)) return 'look'
  if (RUNGS.cross.some((rung) => rung.id === attempt.caseId)) return 'cross'
  if (attempt.caseId === RUNGS.flow[0].id) return 'first'
  if (RUNGS.flow.some((rung) => rung.id === attempt.caseId)) return 'pairs'
  return attempt.caseId.startsWith('f2l-') ? 'inside' : undefined
}

/** The days a habit was drilled, up to the last break of three weeks. */
function drillDays(attempts: TrainerAttempt[], now: number) {
  const reps = new Map<Habit, Map<number, number[]>>()
  for (const attempt of attempts) {
    const habit = habitOf(attempt)
    if (!habit) continue
    const days = reps.get(habit) ?? new Map<number, number[]>()
    const day = dayOf(attempt.recordedAt!)
    days.set(day, [...(days.get(day) ?? []), attempt.recordedAt!])
    reps.set(habit, days)
  }
  return [...reps].flatMap(([habit, days]) => {
    const drilled = [...days].filter(([, at]) => at.length >= REPS_A_DAY).sort(([left], [right]) => right - left)
    if (!drilled.length || now - drilled[0][0] > REST) return []
    const pause = drilled.findIndex(([day], index) => index > 0 && drilled[index - 1][0] - day > REST)
    const recent = pause < 0 ? drilled : drilled.slice(0, pause)
    return [{ habit, days: recent.length, since: Math.min(...recent.at(-1)![1]), last: recent[0][0] }]
  }).sort((left, right) => right.last - left.last)
}

const ofTen = (share: number) => (share > 0 && share < 0.05 ? 'hardly any' : share > 0.95 && share < 1 ? 'nearly all' : `${Math.round(share * 10)} of 10`)

/** What the drills of the last weeks did to the solves, the latest drill first. Silent while it cannot be told. */
export function readWeeks(solves: SolveRecord[], stages: StageRecord[], attempts: TrainerAttempt[], now = Date.now()): Weeks[] {
  const drilled = drillDays(attempts, now).filter(({ days }) => days >= DRILL_DAYS)
  if (!drilled.length) return []
  const grouped = stagesBySolve(stages)
  const ordered = solves.filter((solve) => solve.moveOffsetsMs?.length).sort((left, right) => left.endedAt - right.endedAt)
  const costsOf = (list: SolveRecord[]) => list.flatMap((solve): SolveCosts | SolveCosts[] => solveCosts(solve, grouped.get(solve.id) ?? []) ?? [])
  const untouched = LOSS_KINDS.filter((kind) => !drilled.some(({ habit }) => habit === kind))

  return drilled.flatMap(({ habit, days, since }): Weeks[] => {
    const after = ordered.filter((solve) => solve.endedAt >= since)
    if (!after.length || after.at(-1)!.endedAt - since < LEAST_DAYS * DAY) return []
    const baseline = costsOf(ordered.filter((solve) => solve.endedAt < since).slice(-BASELINE))
    const was = baseline.slice(-SOLVES)
    const is = costsOf(after.slice(-SOLVES))
    if (was.length < SOLVES * 0.9 || is.length < SOLVES * 0.9) return []

    const good = goodLevel(baseline)
    const share = (list: SolveCosts[], kind: LossKind) => list.filter((entry) => shows(entry, good, kind)).length / list.length
    const fall = (kind: LossKind) => share(was, kind) - share(is, kind)
    const [before, now] = [share(was, habit), share(is, habit)]
    const middle = (before + now) / 2
    const sure = (before - now) / Math.sqrt(Math.max(1e-6, middle * (1 - middle) * (1 / was.length + 1 / is.length)))
    const others = untouched.map(fall).sort((left, right) => left - right)
    const rest = others[others.length >> 1] ?? 0

    const { name, other } = HABITS[habit]
    const count = `${ofTen(now)} solves now, ${ofTen(before)} before`
    if (sure >= SURE && fall(habit) - rest >= MORE_THAN_THE_REST) return [{ kind: habit, outcome: 'helped', text: `Your drills for ${name} work: ${count}.` }]
    if (sure >= SURE) return [{ kind: habit, outcome: 'better', text: `Your solves got cleaner all over, ${name} too: ${count}.` }]
    if (days < DRILL_DAYS_FOR_NO || before === 0) return []
    return [{ kind: habit, outcome: 'same', other: other.trainer, text: `Your drills for ${name} have not reached your solves yet: ${count}. Next comes another exercise for it, ${other.name}.` }]
  })
}
