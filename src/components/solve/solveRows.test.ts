import { expect, it } from 'vitest'
import type { SolveRecord } from '../../domain/models'
import { solveRows } from './solveRows'

it('counts a half turn once, and a penalty does not slow the hands down', () => {
  const solve = { id: 's', startedAt: 0, endedAt: 10_000, penalty: 'none', moves: Array.from({ length: 50 }, (_, index) => 'RRUFFDLLBU'[index % 10]) } as SolveRecord
  expect(solveRows([solve])[0].tps).toBe('3.50')
  expect(solveRows([{ ...solve, penalty: '+2' }])[0]).toMatchObject({ tps: '3.50', time: '12.00' })
})
