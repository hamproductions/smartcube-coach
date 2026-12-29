import 'fake-indexeddb/auto'
import { cleanup, render, screen } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import type { SolveRecord } from '../../../domain/models'
import { clearDatabase, repositories } from '../../../storage/database'
import { PlanPage } from './PlanPage'

const solve = (source: SolveRecord['source']) => ({ id: 'one', sessionId: 'default', source, puzzle: '3x3x3', scramble: 'R', scrambleGenerator: '', startedAt: 0, endedAt: 15_000, penalty: 'none', analysisVersion: '', rawEventIds: [], moves: ["R'"] }) as SolveRecord

beforeEach(async () => { cleanup(); await clearDatabase() })

it.each(['cube', 'acubemy', undefined] as const)('says the same true thing to everybody, whatever solves they have (%s)', async (source) => {
  if (source) await repositories.solves.put(solve(source))
  render(<PlanPage />)
  expect(await screen.findByText(/Written from one solver's 1000 solves/)).toBeInTheDocument()
  expect(screen.queryByText(/your 1000 solves/)).not.toBeInTheDocument()
})
