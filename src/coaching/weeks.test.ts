import { expect, it } from 'vitest'
import { IMPORTED_ANALYSIS, type SolveRecord, type StageRecord, type TrainerAttempt } from '../domain/models'
import { readWeeks, type OtherExercise } from './weeks'

const DAY = 86_400_000
const NAMES = ['Cross', 'F2L 1', 'F2L 2', 'F2L 3', 'F2L 4', 'OLL', 'PLL']
const START = new Date(2026, 9, 1, 12).getTime()

/** `first` is the wait after the cross, `inside` a stop in the middle of the second pair, `rest` a wait before every other step. */
function history(days: number, wait: (day: number, index: number) => { first?: number; inside?: number; rest?: number }) {
  const solves: SolveRecord[] = []
  const stages: StageRecord[] = []
  for (let day = 0; day < days; day += 1) for (let index = 0; index < 12; index += 1) {
    const id = `${day}-${index}`
    const { first = 200, inside = 100, rest = 200 } = wait(day, index)
    let now = 0
    const at = Array.from({ length: 42 }, (_, turn) => { if (turn) now += turn === 6 ? first : turn === 15 ? inside : turn % 6 ? 100 : rest; return now })
    const startedAt = START + day * DAY + index * 60_000
    solves.push({ id, sessionId: 'default', puzzle: '3x3x3', scramble: '', scrambleGenerator: '', startedAt, endedAt: startedAt + now, penalty: 'none', analysisVersion: '', rawEventIds: [], source: 'cube', moves: at.map((_, turn) => 'RUFLDB'[turn % 6]), moveOffsetsMs: at })
    stages.push(...NAMES.map((name, stage) => ({ id: `${id}-${name}`, solveId: id, method: 'cfop', name, startEvent: stage * 6, firstMoveEvent: stage * 6, endEvent: stage * 6 + 5, moveCount: 6, rotationCount: 0, recognitionMs: stage > 4 ? rest : undefined }) as StageRecord))
  }
  return { solves, stages }
}
const reps = (caseId: string, days: number[], sessionId = 'coach-day') => days.flatMap((day) => Array.from({ length: 5 }, (_, rep) => ({ id: `${day}-${rep}`, sessionId, caseId, recordedAt: START + day * DAY - 3_600_000 + rep * 30_000 }) as TrainerAttempt))
const drills = (caseId: string, ...days: number[]) => reps(caseId, days)
const read = ({ solves, stages }: ReturnType<typeof history>, attempts: TrainerAttempt[], others?: OtherExercise) => readWeeks(solves, stages, attempts, others, solves.at(-1)!.endedAt + 1000)
const inTen = (day: number, index: number, count: number) => (index + day * 12) * 7 % 10 < count
const HALF = 30

it('says that a drill worked when its own stop got rarer and the rest did not', () => {
  const solves = history(60, (day, index) => ({ first: inTen(day, index, day < HALF ? 7 : 0) ? 1500 : 200, inside: inTen(day, index, 7) ? 900 : 100 }))
  expect(read(solves, drills('coach:flow-1', 30, 40, 50))).toEqual([{ kind: 'first', outcome: 'helped', text: 'Your drills work: you never stop after the cross now. It was 7 of 10.' }])
})

it('does not give the drill the credit when everything got better', () => {
  const solves = history(60, (day, index) => (inTen(day, index, day < HALF ? 7 : 0) ? { first: 1500, inside: 900, rest: 1500 } : {}))
  expect(read(solves, drills('coach:flow-1', 30, 40, 50))).toMatchObject([{ outcome: 'better', text: expect.stringContaining('all over') }])
})

/** Day after day like the app: a daily drill, the other exercise opened on some days, and what is found out is written down. */
function live(solves: ReturnType<typeof history>, caseId: string, from: number, openOn: number[]) {
  const others: OtherExercise = {}
  const said: Array<{ day: number; outcome: string; text: string; offer?: string; isOld?: boolean }> = []
  const days = solves.solves.length / 12
  for (let day = from + 1; day < days; day += 1) {
    const now = START + day * DAY + 13 * 60_000
    if (openOn.includes(day)) others.first = { ...others.first, opened: [...(others.first?.opened ?? []), START + day * DAY - 1000] }
    const attempts = drills(caseId, ...Array.from({ length: day - from + 1 }, (_, index) => from + index))
    for (const entry of readWeeks(solves.solves.filter((solve) => solve.endedAt <= now), solves.stages, attempts, others, now)) {
      said.push({ day, outcome: entry.outcome, text: entry.text, offer: entry.other?.trainer, isOld: entry.isOld })
      if (entry.verdict) others.first = { opened: others.first?.opened ?? [], verdict: entry.verdict }
    }
  }
  return said
}

it('keeps an exercise that helped, and never gives its success to the drill', () => {
  const said = live(history(140, (day, index) => ({ first: inTen(day, index, day < 50 ? 7 : 1) ? 1500 : 200 })), 'coach:flow-1', 30, [45, 48, 51, 54, 57, 60])
  expect(said.find((entry) => entry.outcome === 'helped')?.text).toContain('Cross and first pair works')
  expect(said.filter((entry) => entry.text.startsWith('Your drills') && entry.outcome === 'helped')).toEqual([])
  expect(said.filter(({ day }) => day > 100).every((entry) => entry.offer === 'cross-plan' && entry.isOld)).toBe(true)
  expect(said.filter(({ day }) => day > 100).length).toBe(39)
})

it('praises nobody when the drill went on and the other exercise was opened too rarely to be judged', () => {
  const said = live(history(140, (day, index) => ({ first: inTen(day, index, day < 45 ? 7 : 1) ? 1500 : 200 })), 'coach:flow-1', 30, [45, 48])
  expect(said.some((entry) => entry.outcome === 'trying')).toBe(true)
  expect(said.filter((entry) => entry.outcome === 'helped')).toEqual([])
})

it('does not bring back an exercise it gave up', () => {
  const said = live(history(110, (day, index) => ({ first: inTen(day, index, day < 78 ? 7 : 1) ? 1500 : 200 })), 'coach:flow-1', 30, [42, 45, 48, 51, 54, 57, 60])
  const given = said.find((entry) => entry.outcome === 'same' && entry.text.startsWith('Cross and first pair'))!
  expect(given.day).toBeGreaterThan(50)
  expect(said.filter(({ day, outcome }) => day > given.day && outcome === 'trying')).toEqual([])
  expect(said.filter(({ text }) => text.startsWith('Cross and first pair works'))).toEqual([])
  for (let day = given.day; day < given.day + 20; day += 1) expect(said.some((entry) => entry.day === day && entry.outcome === 'same')).toBe(true)
})

it('does not say all over when something got worse', () => {
  const both = history(60, (day, index) => ({ ...(inTen(day, index, day < HALF ? 7 : 0) ? { first: 1500 } : {}), rest: inTen(day, index, day < HALF ? 2 : 6) ? 1500 : 200, inside: inTen(day, index, day < HALF ? 7 : 3) ? 900 : 100 }))
  expect(read(both, [...drills('coach:flow-1', 30, 40, 50), ...drills('coach:flow-2', 31)]).map((entry) => entry.outcome)).not.toContain('better')
  const solves = history(60, (day, index) => ({ ...(inTen(day, index, day < HALF ? 7 : 0) ? { first: 1500, rest: 1500 } : {}), inside: inTen(day, index, day < HALF ? 2 : 5) ? 900 : 100 }))
  expect(read(solves, drills('coach:flow-1', 30, 40, 50)).map((entry) => entry.outcome)).not.toContain('better')
})

it('never speaks of getting cleaner all over when only the drilled habit moved', () => {
  const solves = history(60, (day, index) => ({ first: (index + day * 12) % (day < HALF ? 9 : 50) === 0 ? 1500 : 200 }))
  expect(read(solves, drills('coach:flow-1', 30, 40, 50, 52, 54)).map((entry) => entry.outcome)).not.toContain('better')
  expect(read(solves, drills('coach:flow-1', 30, 40, 50, 52, 54)).map((entry) => entry.outcome)).not.toContain('same')
})

it('offers another exercise when nothing changed, only after five days, and judges that one from its first day', () => {
  const solves = history(60, (day, index) => ({ first: inTen(day, index, 7) ? 1500 : 200 }))
  expect(read(solves, drills('coach:flow-1', 30, 40, 50))).toEqual([])
  expect(read(solves, drills('coach:flow-1', 30, 35, 40, 45, 50))).toMatchObject([{ outcome: 'same', other: { trainer: 'cross-plan', name: 'Cross and first pair' } }])
  const later = history(90, (day, index) => ({ first: inTen(day, index, day < 60 ? 7 : 0) ? 1500 : 200 }))
  const opened = { opened: [60, 65, 80].map((day) => START + day * DAY - 1000) }
  expect(read(later, drills('coach:flow-1', 30, 35, 40, 45, 50), { first: opened })).toMatchObject([{ kind: 'first', outcome: 'helped', other: { trainer: 'cross-plan', name: 'Cross and first pair' }, text: 'Cross and first pair works: you never stop after the cross now. It was 7 of 10.' }])
  const once = { opened: [START + 56 * DAY] }
  expect(read(solves, drills('coach:flow-1', 30, 35, 40, 45, 50, 57), { first: once })).toMatchObject([{ outcome: 'trying', other: { trainer: 'cross-plan' } }])
  const noUse = read(history(90, (day, index) => ({ first: inTen(day, index, 7) ? 1500 : 200 })), drills('coach:flow-1', 30, 35, 40, 45, 50), { first: { opened: [60, 65, 70, 75, 85].map((day) => START + day * DAY - 1000) } })
  expect(noUse).toMatchObject([{ outcome: 'same', text: expect.stringContaining('Cross and first pair has not helped enough with this yet: you stop after the cross in 7 of 10 solves, as before.') }])
  expect(noUse[0].other).toBeUndefined()
})

it('stays silent without enough drills, solves or days, and forgets a drill that rests', () => {
  const solves = history(60, (day, index) => ({ first: inTen(day, index, day < HALF ? 7 : 0) ? 1500 : 200 }))
  expect(read(solves, [])).toEqual([])
  expect(read(solves, drills('coach:flow-1', 30, 40))).toEqual([])
  expect(read(solves, drills('coach:flow-1', 55, 56, 57))).toEqual([])
  expect(read(solves, drills('coach:flow-1', 1, 2, 3))).toEqual([])
  expect(readWeeks([], [], drills('coach:flow-1', 30, 40, 50), {}, START + 60 * DAY)).toEqual([])
})

it('counts only what was drilled for a habit, and never compares two ways of cutting a solve', () => {
  const solves = history(60, (day, index) => ({ inside: inTen(day, index, 7) ? 900 : 100 }))
  const days = [30, 35, 40, 45, 50]
  expect(read(solves, drills('f2l-fr-36', ...days))).toEqual([])
  expect(read(solves, reps('f2l-stuck-edge-1', days, 'trainer-f2l'))).toEqual([])
  expect(read(solves, drills('f2l-stuck-edge-1', ...days))).toMatchObject([{ kind: 'inside', outcome: 'same' }])
  const mixed = { ...solves, solves: solves.solves.map((solve, index) => (index < HALF * 12 ? { ...solve, analysisVersion: IMPORTED_ANALYSIS } : solve)) }
  expect(read(mixed, drills('f2l-stuck-edge-1', ...days))).toEqual([])
  const imported = { ...solves, solves: solves.solves.map((solve, index, all) => (index < all.length - 1 ? { ...solve, analysisVersion: IMPORTED_ANALYSIS } : solve)) }
  expect(read(imported, drills('f2l-stuck-edge-1', ...days))).toMatchObject([{ outcome: 'same' }])
})

it('never contradicts itself in the numbers', () => {
  const fewer = history(60, (day, index) => ({ first: (index + day * 12) % 100 < (day < HALF ? 14 : 5) ? 1500 : 200 }))
  const [praise] = read(fewer, drills('coach:flow-1', 30, 40, 50))
  expect(praise.text).toBe('Your drills work: you stop after the cross less often now, in about 1 of 10 solves.')
  const slightly = history(60, (day, index) => ({ first: (index + day * 12) * 7 % 20 < (day < HALF ? 11 : 9) ? 1500 : 200 }))
  const [notYet] = read(slightly, drills('coach:flow-1', 30, 35, 40, 45, 50))
  expect(notYet?.text).toBe('Your drills have not helped enough with this yet: you stop after the cross in 5 of 10 solves now. It was 6 of 10.')
})
