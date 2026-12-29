import { expect, it } from 'vitest'
import { splitsOf } from '../components/solve/solveRows'
import { solveSplits } from './bottleneck'
import type { StageRecord } from './models'

it('adds up to the time of the solve, the last turn of the top included', () => {
  const names = ['Cross', 'F2L 1', 'F2L 2', 'F2L 3', 'F2L 4', 'OLL', 'PLL', 'AUF']
  const stages = names.map((name, index) => ({ id: name, solveId: 's', name, startEvent: index, recognitionMs: 400, executionMs: 600 }) as StageRecord)
  const { cross, f2l, oll, pll } = solveSplits('s', stages)
  expect([cross, f2l, oll, pll]).toEqual([1000, 4000, 1000, 2000])
  expect(splitsOf(stages).map(({ seconds }) => seconds)).toEqual([1, 4, 1, 2])
})
