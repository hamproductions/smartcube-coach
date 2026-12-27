import { expect, it } from 'vitest'
import type { SolveRecord, StageRecord, TrainerAttempt } from '../domain/models'
import { readWeeks } from './weeks'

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
const drills = (caseId: string, ...days: number[]) => days.flatMap((day) => Array.from({ length: 5 }, (_, rep) => ({ id: `${day}-${rep}`, sessionId: 'coach-day', caseId, recordedAt: START + day * DAY - 3_600_000 + rep * 30_000 }) as TrainerAttempt))
const read = ({ solves, stages }: ReturnType<typeof history>, attempts: TrainerAttempt[]) => readWeeks(solves, stages, attempts, solves.at(-1)!.endedAt + 1000)
const often = (index: number) => index % 10 < 7

it('says that a drill worked when its own stop got rarer and the rest did not', () => {
  const solves = history(30, (day, index) => ({ first: often(index + day * 12) && day < 15 ? 1500 : 200, inside: often(index + day * 12) ? 900 : 100 }))
  expect(read(solves, drills('coach:flow-1', 15, 17, 20))).toEqual([{ kind: 'first', outcome: 'helped', text: 'Your drills for the stop after the cross work: 0 of 10 solves now, 7 of 10 before.' }])
})

it('does not give the drill the credit when everything got better', () => {
  const solves = history(30, (day, index) => (often(index + day * 12) && day < 15 ? { first: 1500, inside: 900, rest: 1500 } : {}))
  expect(read(solves, drills('coach:flow-1', 15, 17, 20))).toMatchObject([{ outcome: 'better', text: expect.stringContaining('all over') }])
})

it('moves on to another exercise when nothing changed, but only after five days of drilling', () => {
  const solves = history(30, (day, index) => ({ first: often(index + day * 12) ? 1500 : 200 }))
  expect(read(solves, drills('coach:flow-1', 15, 17, 20))).toEqual([])
  expect(read(solves, drills('coach:flow-1', 15, 17, 20, 22, 25))).toMatchObject([{ outcome: 'same', other: 'cross-goal' }])
})

it('stays silent without enough drills, solves or days, and forgets a drill that rests', () => {
  const solves = history(30, (day, index) => ({ first: often(index) && day < 15 ? 1500 : 200 }))
  expect(read(solves, [])).toEqual([])
  expect(read(solves, drills('coach:flow-1', 15, 17))).toEqual([])
  expect(read(solves, drills('coach:flow-1', 26, 27, 28))).toEqual([])
  expect(read(solves, drills('coach:flow-1', 1, 2, 3))).toEqual([])
  expect(readWeeks([], [], drills('coach:flow-1', 15, 17, 20), START + 30 * DAY)).toEqual([])
})
