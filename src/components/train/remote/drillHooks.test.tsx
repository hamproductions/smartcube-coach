import { act, renderHook, waitFor } from '@testing-library/react'
import type { KPuzzle } from 'cubing/kpuzzle'
import { puzzles } from 'cubing/puzzles'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { savedCrosses } from '../../../coaching/crossDrill'
import type { TrainerAttempt } from '../../../domain/models'
import type { Pose } from './pose'
import { useCrosses } from './useCrosses'
import { usePairs } from './usePairs'

const hands = vi.hoisted(() => ({ turn: (_: { rawMoves: Array<{ move: string }> }) => {}, made: vi.fn<() => Promise<{ setup: string }>>() }))
vi.mock('../../../device/CubeConnection', () => ({ subscribeResolvedMoves: (listener: typeof hands.turn) => { hands.turn = listener; return () => {} } }))
vi.mock('../../../coaching/pairsDrill', async (load) => ({ ...await load<object>(), pairsStart: hands.made }))
vi.mock('../../../coaching/crossDrill', async (load) => ({ ...await load<object>(), crossOf: async (need: number) => ({ setup: "R U R' U' F' R'", need, shortest: ['R', 'F'] }) }))

/** An easy pair at the left and one that sits in its slot the wrong way round. That one goes in first. */
const START = { setup: "L' U L R U' R' U R U2 R' U R U' R'" }
const STUCK_FIRST = "R U R' U' R U2 R' U' R U R'"
let puzzle: KPuzzle
let now = 10_000
const turn = (moves: string) => act(async () => { for (const move of moves.split(' ')) { now += 200; hands.turn({ rawMoves: [{ move }] }) } })
const shared = { rotation: '', pose: { current: undefined as unknown as Pose }, active: true, onShown: () => {} }

beforeAll(async () => { puzzle = await puzzles['3x3x3'].kpuzzle() })
beforeEach(() => { vi.spyOn(performance, 'now').mockImplementation(() => now); hands.made.mockReset().mockResolvedValue(START) })
afterEach(() => vi.restoreAllMocks())

const pairs = async (onRecord: (attempt: TrainerAttempt) => Promise<void> = async () => {}) => {
  const { result } = renderHook(() => usePairs({ ...shared, puzzle, onRecord }))
  await waitFor(() => expect(result.current.start).toBeDefined())
  return result
}

it('closes the view of a passed pair with Again, and shows it at the next look also after a delete', async () => {
  const drill = await pairs()
  await turn(STUCK_FIRST)
  act(() => drill.current.go('again'))
  expect(drill.current.last?.moments).toHaveLength(1)
  act(() => drill.current.look())
  expect(drill.current.passed).toBeDefined()
  act(() => drill.current.go('again'))
  expect(drill.current.passed).toBeUndefined()
  act(() => drill.current.look())
  act(() => drill.current.forget('an older one'))
  expect(drill.current.passed).toBeUndefined()
  act(() => drill.current.look())
  expect(drill.current.passed).toBeDefined()
})

it('still says that no cube could be made when the last one was saved after that', async () => {
  let saved = () => {}
  hands.made.mockResolvedValueOnce(START).mockRejectedValue(new Error('no'))
  const drill = await pairs(() => new Promise((resolve) => { saved = resolve }))
  await turn(STUCK_FIRST)
  await act(async () => drill.current.go('next'))
  await waitFor(() => expect(drill.current.error).toContain('No cube'))
  await act(async () => saved())
  expect(drill.current.error).toContain('No cube')
})

it('keeps a finished cross when the page is left during its pair, once', async () => {
  const kept: TrainerAttempt[] = []
  const { result, unmount } = renderHook(() => useCrosses({ ...shared, puzzle, history: [], withPair: true, onRecord: async (attempt) => { kept.push(attempt) } }))
  await waitFor(() => expect(result.current.start).toBeDefined())
  await turn('R F U')
  expect(result.current.isCrossIn).toBe(true)
  unmount()
  expect(savedCrosses(kept)).toMatchObject([{ isDone: true, isWithPair: true, pair: { isDone: false } }])
})
