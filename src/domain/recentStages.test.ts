import { expect, it } from 'vitest'
import type { SolveRecord, StageRecord } from './models'
import { recentStages } from './recentStages'
import { solveVerdict } from './solveVerdict'

const COUNT = 200
/** A solver who took 4 s for the cross in the first half and takes 2 s since then. The ids are in no order, as in the database. */
const idOf = (index: number) => `${(index * 7919) % 1009}-${index}`
const solves = Array.from({ length: COUNT }, (_, index) => ({ id: idOf(index), endedAt: index * 60_000, penalty: 'none' }) as SolveRecord)
const stages = solves.map((solve, index) => ({ id: `${solve.id}:cross`, solveId: solve.id, name: 'Cross', recognitionMs: 0, executionMs: index < COUNT / 2 ? 4000 : 2000, moveCount: 8 }) as StageRecord)
const stored = [...stages].sort((left, right) => (left.id < right.id ? -1 : 1))

it('calls usual what the last solves were like, not fifty accidental ones', () => {
  const last = stored.filter((stage) => stage.solveId === solves.at(-1)!.id)
  expect(solveVerdict(last, recentStages(solves, stored)).stages[0].usualMs).toBe(2000)
  const early = solves[60]
  expect(solveVerdict(stored.filter((stage) => stage.solveId === early.id), recentStages(solves, stored, early.endedAt)).stages[0].usualMs).toBe(4000)
})

it('leaves out what was not finished, and solves without stages take no place', () => {
  const dnf = { ...solves[0], id: 'dnf', endedAt: 1e9, penalty: 'dnf' } as SolveRecord
  const byHand = { ...solves[0], id: 'by hand', endedAt: 2e9 } as SolveRecord
  const read = recentStages([byHand, ...solves, dnf], [...stored, { ...stages[0], solveId: 'dnf' }], Infinity, 3)
  expect(read.map((stage) => stage.solveId)).toEqual([197, 198, 199].map(idOf))
})
