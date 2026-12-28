import { IMPORTED_ANALYSIS, type SolveRecord, type StageRecord, type TrainerAttempt } from '../domain/models'
import { LOOK_ID } from './compose'
import { REBUILT } from './history/acubemy'
import { dayOf } from './mastery'
import { LOSS_KINDS, goodLevel, shows, solveCosts, stagesBySolve, type LossKind, type SolveCosts } from './round'
import { RUNGS } from './skills'

const DAY = 86_400_000
/** A few days of solving, so that one good day decides nothing. */
const SOLVES = 300
const LEAST_DAYS = 7
const DRILL_DAYS = 3
const DRILL_DAYS_FOR_NO = 5
const REPS_A_DAY = 3
const REST = 21 * DAY
const BASELINE = 1000
const SURE = 3
const MORE_THAN_THE_REST = 0.15
/** The rest counts as better when it fell by this much, and by a third of what the drilled habit fell. */
const REST_FELL = 0.05
/** "Not yet" is only said when a third less can be ruled out. */
const USEFUL = 1 / 3
const RULED_OUT = 1.6
/** Every half of the time since has to be better than every half of the time before, so that no good stretch counts as a habit. */
const HALVES_APART = 0.05

export type Habit = Exclude<LossKind, 'case' | 'long' | 'order'>
const HABITS: Record<Habit, { does: string; other: { trainer: string; name: string } }> = {
  cross: { does: 'stop in the cross', other: { trainer: 'cross-plan', name: 'Cross in one go' } },
  first: { does: 'stop after the cross', other: { trainer: 'cross-plan', name: 'Cross and first pair' } },
  pairs: { does: 'wait between pairs', other: { trainer: 'f2l-cube', name: 'Covered pairs' } },
  inside: { does: 'stop inside a pair', other: { trainer: 'f2l-cube', name: 'Covered pairs' } },
  look: { does: 'wait before the last layer', other: { trainer: 'cases', name: 'Last-layer cases' } }
}

/** For each habit: when the other exercise was opened, one entry each time, and what came of it. */
export const OTHER_EXERCISE = 'coach.other'
export type OtherVerdict = { outcome: 'helped' | 'same'; at: number; text: string }
export type OtherExercise = Partial<Record<Habit, { opened: number[]; verdict?: OtherVerdict }>>

export type Weeks = {
  kind: Habit
  /** `better` is when everything got better, so nobody can say that it was the drill. `trying` is another exercise that cannot be judged yet. */
  outcome: 'helped' | 'better' | 'same' | 'trying'
  text: string
  /** The exercise to open instead of the drill, from the day the drill was found to change nothing until this one is too. */
  other?: { trainer: string; name: string }
  /** Just found out about the other exercise. It has to be written down, or it would be judged anew every day. */
  verdict?: OtherVerdict
  /** Said for three weeks already. */
  isOld?: boolean
}

/** From these moments on the habits have another exercise than before. What was opened earlier says nothing about it. */
const CHANGED_AT: Partial<Record<Habit, number>> = { cross: Date.UTC(2026, 11, 28, 7), pairs: Date.UTC(2026, 11, 28, 7), inside: Date.UTC(2026, 11, 28, 7), first: Date.UTC(2026, 11, 28, 14, 10) }
export const otherSince = (habit: Habit) => CHANGED_AT[habit] ?? 0

export const isHabit = (name: string): name is Habit => name in HABITS

function habitOf(attempt: TrainerAttempt): Habit | undefined {
  if (!attempt.sessionId.startsWith('coach-') || attempt.recordedAt === undefined) return undefined
  if (attempt.caseId.startsWith(LOOK_ID)) return 'look'
  if (RUNGS.cross.some((rung) => rung.id === attempt.caseId)) return 'cross'
  if (attempt.caseId === RUNGS.flow[0].id) return 'first'
  if (RUNGS.flow.some((rung) => rung.id === attempt.caseId)) return 'pairs'
  return attempt.caseId.startsWith('f2l-stuck-edge-') ? 'inside' : undefined
}

type Campaign = { days: number; since: number; last: number }

/** The days something was practised, up to the last break of three weeks. */
function campaign(times: number[], repsADay: number, now: number): Campaign | undefined {
  const days = new Map<number, number[]>()
  for (const at of times) {
    const day = dayOf(at)
    const list = days.get(day)
    if (list) list.push(at)
    else days.set(day, [at])
  }
  const practised = [...days].filter(([, at]) => at.length >= repsADay).sort(([left], [right]) => right - left)
  if (!practised.length || now - practised[0][0] > REST) return undefined
  const pause = practised.findIndex(([day], index) => index > 0 && practised[index - 1][0] - day > REST)
  const recent = pause < 0 ? practised : practised.slice(0, pause)
  return { days: recent.length, since: Math.min(...recent.at(-1)![1]), last: Math.max(...recent[0][1]) }
}

/** acubemy cuts a solve into stages in its own way, and without raw data its times are close, not exact. Only solves of one kind are compared. */
const wayOf = (solve: SolveRecord) => (solve.analysisVersion !== IMPORTED_ANALYSIS ? 'own' : solve.verificationDetail === REBUILT ? 'rebuilt' : 'imported')
const mostOften = (ways: string[]) => [...new Set(ways)].sort((left, right) => ways.filter((way) => way === right).length - ways.filter((way) => way === left).length)[0]

const ofTen = (share: number) => (share > 0 && share < 0.05 ? 'hardly any' : share > 0.95 && share < 1 ? 'nearly all' : `${Math.round(share * 10)} of 10`)
/** How often it happens in the solves, so that nobody has to guess what is counted or whether less is better. */
const sayCount = (does: string, present: number, before: number, isLess: boolean) => {
  const [now, once] = [ofTen(present), ofTen(before)]
  if (now === once) return isLess ? `you ${does} less often now, in ${now.endsWith('of 10') ? 'about ' : ''}${now} solves.` : `you ${does} in ${now} solves, as before.`
  return `you ${present === 0 ? `never ${does} now` : `${does} in ${now} solves now`}. It was ${once}.`
}

/**
 * What the drills of the last weeks did to the solves, the latest drill first. Silent while it cannot be told.
 * The solves since the first drill are compared with the ones before it, and with everything that was not drilled.
 */
export function readWeeks(solves: SolveRecord[], stages: StageRecord[], attempts: TrainerAttempt[], others: OtherExercise = {}, now = Date.now()): Weeks[] {
  const times = new Map<Habit, number[]>()
  for (const attempt of attempts) {
    const habit = habitOf(attempt)
    if (!habit) continue
    const list = times.get(habit)
    if (list) list.push(attempt.recordedAt!)
    else times.set(habit, [attempt.recordedAt!])
  }
  const settled = (Object.keys(others) as Habit[]).flatMap((habit): Weeks[] => {
    const verdict = others[habit]?.verdict
    return verdict?.outcome === 'helped' ? [{ kind: habit, outcome: 'helped', text: verdict.text, other: HABITS[habit].other, isOld: now - verdict.at > REST }] : []
  })
  const givenUp = (Object.keys(others) as Habit[]).flatMap((habit): Weeks[] => {
    const verdict = others[habit]?.verdict
    return verdict?.outcome === 'same' && now - verdict.at < REST ? [{ kind: habit, outcome: 'same', text: verdict.text }] : []
  })
  const drilled = [...times].filter(([habit]) => !settled.some(({ kind }) => kind === habit)).flatMap(([habit, at]) => {
    // After an exercise was given up, the drill starts afresh, and so does the exercise.
    const from = others[habit]?.verdict?.at ?? 0
    const other = campaign((others[habit]?.opened ?? []).filter((time) => time > from), 1, now)
    const own = campaign(at.filter((time) => time > from), REPS_A_DAY, now)
    const isOther = other !== undefined && other.last > (own?.since ?? 0)
    const entry = isOther ? other : own
    return entry ? [{ habit, isOther, ...entry }] : []
  }).sort((left, right) => right.last - left.last)
  if (!drilled.some(({ days, isOther }) => isOther || days >= DRILL_DAYS)) return [...givenUp, ...settled]

  const timed = solves.filter((solve) => solve.moveOffsetsMs?.length).sort((left, right) => left.endedAt - right.endedAt)
  const grouped = stagesBySolve(stages)
  const known = new Map<string, SolveCosts | undefined>()
  const costsOf = (list: SolveRecord[]) => list.flatMap((solve): SolveCosts | SolveCosts[] => {
    if (!known.has(solve.id)) known.set(solve.id, solveCosts(solve, grouped.get(solve.id) ?? []))
    return known.get(solve.id) ?? []
  })
  // A stuck pair before an easy one is a reason for long pairs, not a habit of its own here.
  const untouched = LOSS_KINDS.filter((kind) => kind !== 'order' && !drilled.some(({ habit }) => habit === kind) && !settled.some((entry) => entry.kind === kind))

  const judge = ({ habit, isOther, days, since }: (typeof drilled)[number]): Weeks | undefined => {
    if (days < DRILL_DAYS) return undefined
    const way = mostOften(timed.filter((solve) => solve.endedAt >= since).map(wayOf))
    const ordered = timed.filter((solve) => wayOf(solve) === way)
    const after = ordered.filter((solve) => solve.endedAt >= since)
    if (!after.length || after.at(-1)!.endedAt - since < LEAST_DAYS * DAY) return undefined
    const baseline = costsOf(ordered.filter((solve) => solve.endedAt < since).slice(-BASELINE))
    const was = baseline.slice(-SOLVES)
    const is = costsOf(after.slice(-SOLVES))
    if (was.length < SOLVES * 0.9 || is.length < SOLVES * 0.9) return undefined

    const good = goodLevel(baseline)
    const share = (list: SolveCosts[], kind: LossKind) => list.filter((entry) => shows(entry, good, kind)).length / list.length
    const fall = (kind: LossKind) => share(was, kind) - share(is, kind)
    const before = share(was, habit)
    const present = share(is, habit)
    const middle = (before + present) / 2
    const doubt = Math.sqrt(Math.max(1e-6, middle * (1 - middle) * (1 / was.length + 1 / is.length)))
    const others = untouched.map(fall).sort((left, right) => left - right)
    const rest = others[others.length >> 1] ?? 0
    const own = before - present

    const { does, other } = HABITS[habit]
    const practice = isOther ? other.name : 'Your drills'
    const isSure = own >= SURE * doubt
    const count = sayCount(does, present, before, isSure)
    const halves = (list: SolveCosts[]) => [list.slice(0, list.length >> 1), list.slice(list.length >> 1)].map((half) => share(half, habit))
    const isSteady = Math.min(...halves(was)) - Math.max(...halves(is)) >= HALVES_APART
    if (isSure && isSteady && own - rest >= Math.min(MORE_THAN_THE_REST, before * 0.6)) return { kind: habit, outcome: 'helped', text: `${practice} ${isOther ? 'works' : 'work'}: ${count}` }
    if (isSure && rest >= REST_FELL && rest * 3 >= own && others[0] >= 0 && LOSS_KINDS.every((kind) => kind === 'order' || fall(kind) > -REST_FELL + 1e-9)) return { kind: habit, outcome: 'better', text: `Your solves got cleaner all over: ${count}` }
    if (isSure || days < DRILL_DAYS_FOR_NO || own + RULED_OUT * doubt >= before * USEFUL) return undefined
    return { kind: habit, outcome: 'same', text: `${practice} ${isOther ? 'has' : 'have'} not helped enough with this yet: ${count}` }
  }

  const found = drilled.flatMap((entry): Weeks[] => {
    const { does, other } = HABITS[entry.habit]
    const verdict = judge(entry)
    // Another exercise was opened in this time without ever being judged, so nobody can say which of the two it was.
    if (!entry.isOther && verdict?.outcome === 'helped' && others[entry.habit]?.opened?.some((time) => time > entry.since)) return []
    if (!entry.isOther) return verdict ? [verdict.outcome === 'same' ? { ...verdict, other } : verdict] : []
    if (verdict?.outcome === 'better') return [{ ...verdict, other }]
    if (verdict) return [{ ...verdict, other: verdict.outcome === 'same' ? undefined : other, verdict: { outcome: verdict.outcome as OtherVerdict['outcome'], at: now, text: verdict.text } }]
    return [{ kind: entry.habit, outcome: 'trying', other, text: `You are trying ${other.name}, because you ${does}. The coach tells you when it shows in your solves.` }]
  })
  return [...found, ...givenUp.filter(({ kind }) => !found.some((entry) => entry.kind === kind)), ...settled]
}
