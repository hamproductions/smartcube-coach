import 'fake-indexeddb/auto'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import type { SolveRecord } from '../../domain/models'
import { clearDatabase, repositories } from '../../storage/database'
import { readKept } from '../../storage/keptAsNormal'
import { HistoryRoute } from './HistoryRoute'

const solve = (id: string, sessionId: string, at: number) => ({ id, sessionId, puzzle: '3x3x3', scramble: 'R', scrambleGenerator: '', startedAt: at - 15_000, endedAt: at, penalty: 'none', analysisVersion: '', rawEventIds: [], moves: ["R'"] }) as SolveRecord
const go = (hash: string) => act(async () => { window.location.hash = hash; window.dispatchEvent(new HashChangeEvent('hashchange')) })

beforeEach(async () => { cleanup(); await clearDatabase() })

it('never hides the switch while another kind is shown, also when its last solve was set back', async () => {
  await repositories.solves.put(solve('mine', 'default', 1e12))
  await repositories.solves.put(solve('oh', 'one-handed', 1e12 + 60_000))
  await go('#/stats')
  render(<HistoryRoute />)
  fireEvent.click(await screen.findByRole('button', { name: '1 solve' }))
  fireEvent.click(await screen.findByRole('button', { name: 'One-handed' }))
  expect(await screen.findByRole('button', { name: /^One-handed\s+·\s+1 solve$/, hidden: true })).toBeInTheDocument()
  await go('#/stats/oh')
  fireEvent.click(await screen.findByRole('button', { name: 'Normal' }))
  await waitFor(async () => expect((await repositories.solves.get('oh'))?.sessionId).toBe('default'))
  expect(await readKept()).toEqual(new Set(['oh']))
  await go('#/stats')
  expect(await screen.findByText('No solves yet')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Normal' }))
  await waitFor(() => expect(screen.queryByText('No solves yet')).toBeNull())
})
