import 'fake-indexeddb/auto'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { currentKind } from '../../device/currentKind'
import type { SolveRecord } from '../../domain/models'
import { kindOf } from '../../domain/solveKind'
import { clearDatabase, repositories } from '../../storage/database'
import * as moving from '../../storage/moveSolves'
import { useOfferForHistory, useOfferNow } from './useKindOffer'

const MINUTE = 60_000
function solve(id: string, endedAgo: number, oneHanded = false) {
  let now = 0
  const moveOffsetsMs = Array.from({ length: 80 }, (_, turn) => { if (turn) now += turn <= (oneHanded ? 30 : 9) ? (oneHanded ? 1000 : 800) : oneHanded ? 250 : 140; return now })
  const endedAt = Date.now() - endedAgo * MINUTE
  return { id, sessionId: 'default', puzzle: '3x3x3', scramble: 'R', scrambleGenerator: '', startedAt: endedAt - now, endedAt, penalty: 'none', analysisVersion: '', rawEventIds: [], moves: moveOffsetsMs.map(() => 'R'), moveOffsetsMs } as SolveRecord
}
async function fill(ago: number, count = 2) {
  const solves = [...Array.from({ length: 40 }, (_, index) => solve(`usual-${index}`, ago + 60 - index)), ...Array.from({ length: count }, (_, index) => solve(`oh-${index}`, ago + (count - index) * 2, true))]
  for (const entry of solves) await repositories.solves.put(entry)
  return solves
}
const moved = async () => (await repositories.solves.all()).filter((entry) => kindOf(entry) === 'one-handed').map((entry) => entry.id).sort()

beforeEach(async () => { vi.restoreAllMocks(); localStorage.clear(); await clearDatabase() })

it('moves the whole run and sets the switch, also solves that came after the question', async () => {
  const solves = await fill(1, 3)
  const { result } = renderHook(() => useOfferNow(solves.slice(0, -1), 'default'))
  await waitFor(() => expect(result.current?.offer.ids).toHaveLength(2))
  act(() => result.current!.accept())
  await waitFor(() => expect(currentKind()).toBe('one-handed'))
  expect(await moved()).toEqual(['oh-0', 'oh-1', 'oh-2'])
})

it('leaves the switch of today alone when the answer comes the next morning', async () => {
  const solves = await fill(1)
  const { result } = renderHook(() => useOfferNow(solves, 'default'))
  await waitFor(() => expect(result.current).toBeDefined())
  const later = Date.now() + 10 * 60 * MINUTE
  vi.spyOn(Date, 'now').mockReturnValue(later)
  act(() => result.current!.accept())
  await waitFor(async () => expect(await moved()).toEqual(['oh-0', 'oh-1']))
  expect(currentKind(later)).toBe('default')
})

it('takes one no for both pages', async () => {
  const solves = await fill(1)
  const live = renderHook(() => useOfferNow(solves, 'default'))
  await waitFor(() => expect(live.result.current).toBeDefined())
  act(() => live.result.current!.decline())
  await waitFor(() => expect(live.result.current).toBeUndefined())
  expect((await repositories.settings.get('solve.kind.no'))?.value).toEqual(['oh-0', 'oh-1'])
  const stats = renderHook(() => useOfferForHistory(solves))
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 60)) })
  expect(stats.result.current).toBeUndefined()
  expect(await moved()).toEqual([])
})

it('says so when the solves could not be moved, and leaves the switch', async () => {
  const solves = await fill(1)
  vi.spyOn(moving, 'moveSolves').mockRejectedValue(new Error('full'))
  const { result } = renderHook(() => useOfferNow(solves, 'default'))
  await waitFor(() => expect(result.current).toBeDefined())
  act(() => result.current!.accept())
  await waitFor(() => expect(result.current?.problem).toMatch(/Not all of it could be saved/))
  expect(currentKind()).toBe('default')
})
