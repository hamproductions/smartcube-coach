import { act, renderHook, waitFor } from '@testing-library/react'
import type { KPuzzle } from 'cubing/kpuzzle'
import { puzzles } from 'cubing/puzzles'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { savedCrosses } from '../../../coaching/crossDrill'
import type { AlgorithmRecord, TrainerAttempt } from '../../../domain/models'
import { Pose } from './pose'
import { useCrosses } from './useCrosses'
import { defaultAlgorithms } from '../../../domain/training'
import { OUT_OF_PLAN_MS } from './crossRun'
import { NOTICED_LATE_MS } from './useGap'
import { usePairs } from './usePairs'
import { useRemoteCases } from './useRemoteCases'
import { useCaseAttempt } from '../cases/useCaseAttempt'
import { savedResults } from './savedResults'
import { faceTurns } from '../cases/caseState'

const hands = vi.hoisted(() => ({ handle: {} as object | undefined, dropped: true, listeners: new Set<(resolved: { rawMoves: Array<{ move: string }> }) => void>(), turn(resolved: { rawMoves: Array<{ move: string }> }) { for (const listener of [...this.listeners]) listener(resolved) }, made: vi.fn<() => Promise<{ setup: string }>>() }))
vi.mock('../../../device/CubeConnection', () => ({
  subscribeResolvedMoves: (listener: typeof hands.turn) => { hands.listeners.add(listener); return () => { hands.listeners.delete(listener) } },
  useOptionalCubeConnection: () => ({ handle: hands.handle }),
  wasDropped: () => hands.dropped
}))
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
  const { result } = renderHook(() => usePairs({ ...shared, puzzle, onRecord, onTakeBack: async () => {} }))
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
  await waitFor(() => expect(drill.current.error).toContain('Could not set up the pairs'))
  await act(async () => saved())
  expect(drill.current.error).toContain('Could not set up the pairs')
})

it('keeps a finished cross when the page is left during its pair, once', async () => {
  const kept: TrainerAttempt[] = []
  const { result, unmount } = renderHook(() => useCrosses({ ...shared, puzzle, history: [], withPair: true, onRecord: async (attempt) => { kept.push(attempt) }, onTakeBack: async () => {} }))
  await waitFor(() => expect(result.current.start).toBeDefined())
  await turn('R F U')
  expect(result.current.isCrossIn).toBe(true)
  unmount()
  expect(savedCrosses(kept)).toMatchObject([{ isDone: true, isWithPair: true, pair: { isDone: false } }])
})

describe('a gap in the connection', () => {
  let kept: TrainerAttempt[] = []
  const onRecord = async (attempt: TrainerAttempt) => { kept.push(attempt) }
  const onTakeBack = async (id: string) => { kept = kept.filter((attempt) => attempt.id !== id) }
  const cases = ['pll-t', 'pll-y'].map((id) => defaultAlgorithms.find((record) => record.id === id)!)
  /** The cube is lost, stays away for 20 seconds and is there again. */
  const lose = async (rerender: () => void, away = 20_000) => {
    hands.handle = undefined
    await act(async () => rerender())
    now += away
    hands.handle = {}
    await act(async () => rerender())
  }
  const remote = (changes: Partial<Parameters<typeof useRemoteCases>[0]> = {}) => renderHook(() => useRemoteCases({
    ...shared, puzzle, pool: cases, attempts: [], history: [], order: 'slow', failedFirst: true, isRun: false, isCovered: false, onOut: () => {}, algorithmShown: () => false, onRecord, onTakeBack, ...changes
  }))
  const way = (algorithm: string) => faceTurns(algorithm).join(' ')

  beforeEach(() => { kept = []; now = 10_000; hands.dropped = true; hands.handle = {} })
  afterEach(() => vi.useRealTimers())

  it('starts the four pairs over and stores nothing', async () => {
    hands.made.mockResolvedValue(START)
    const { result, rerender } = renderHook(() => usePairs({ ...shared, puzzle, onRecord, onTakeBack }))
    await waitFor(() => expect(result.current.start).toBeDefined())
    await turn(STUCK_FIRST)
    const { start } = result.current
    await lose(rerender)
    expect(result.current).toMatchObject({ start, startedAt: undefined, turned: [], fresh: [] })
    expect(kept).toHaveLength(0)
    await turn(STUCK_FIRST)
    await act(async () => result.current.go('next'))
    expect(kept).toHaveLength(1)
    await lose(rerender)
    expect(kept).toHaveLength(0)
    expect(result.current.fresh).toEqual([])
  })

  it('starts the cross over, and the second try counts with its own time', async () => {
    const { result, rerender } = renderHook(() => useCrosses({ ...shared, puzzle, history: [], withPair: false, onRecord, onTakeBack }))
    await waitFor(() => expect(result.current.start).toBeDefined())
    const { start } = result.current
    await turn('R')
    await lose(rerender)
    expect(result.current).toMatchObject({ start, startedAt: undefined, phase: 'look' })
    await turn('R F')
    expect(savedCrosses(kept)).toMatchObject([{ isDone: true, ms: 200 }])
  })

  it('goes on with another cross when the pair after a finished one was cut off', async () => {
    const { result, rerender } = renderHook(() => useCrosses({ ...shared, puzzle, history: [], withPair: true, onRecord, onTakeBack }))
    await waitFor(() => expect(result.current.start).toBeDefined())
    const { start } = result.current
    await turn('R F U')
    await lose(rerender)
    expect(result.current).toMatchObject({ phase: 'look', isCrossIn: false })
    expect(result.current.start).not.toBe(start)
    expect(kept).toHaveLength(0)
    await turn('R F U')
    await act(async () => result.current.go('next'))
    expect(savedCrosses(kept)).toMatchObject([{ isDone: true, pair: { isDone: false } }])
  })

  it.each([[1000, true, 0], [NOTICED_LATE_MS + 1000, true, 1], [1000, false, 1]])('takes back the miss of a cross only when the cube was lost soon after it (%s ms, lost: %s)', async (late, dropped, left) => {
    hands.dropped = dropped
    const { result, rerender } = renderHook(() => useCrosses({ ...shared, puzzle, history: [], withPair: false, onRecord, onTakeBack }))
    await waitFor(() => expect(result.current.start).toBeDefined())
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await turn('U D')
    now += OUT_OF_PLAN_MS
    await act(async () => { await vi.advanceTimersByTimeAsync(OUT_OF_PLAN_MS) })
    expect(kept).toHaveLength(1)
    now += late
    await lose(rerender)
    expect(kept).toHaveLength(left)
    expect(result.current.phase).toBe(left ? 'open' : 'look')
  })

  it('starts a case over and stores nothing', async () => {
    const { result, rerender } = remote()
    const { record } = result.current.remote!
    await turn(way(record.algorithm).split(' ').slice(0, 5).join(' '))
    await lose(rerender)
    expect(result.current.startedAt).toBeUndefined()
    expect(result.current.remote).toMatchObject({ record, turns: 0 })
    expect(kept).toHaveLength(0)
    await turn(way(record.algorithm))
    const [only, ...others] = savedResults(kept, cases)
    expect(others).toHaveLength(0)
    expect(only.success).toBe(true)
    expect(only.turnMs + (only.lookMs ?? 0)).toBeLessThan(6000)
  })

  it('keeps the miss of a covered case when a turn was heard after it', async () => {
    const { result, rerender } = remote({ isCovered: true })
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await turn('R F')
    now += OUT_OF_PLAN_MS
    await act(async () => { await vi.advanceTimersByTimeAsync(OUT_OF_PLAN_MS) })
    await turn('U')
    await lose(rerender)
    expect(kept).toHaveLength(1)
    expect(result.current.isOut).toBe(true)
  })

  it('takes back a miss also while a sheet is open over the case', async () => {
    const options = { active: true, isCovered: true, puzzle, pool: cases, attempts: [], history: [], order: 'slow' as const, failedFirst: true, isRun: false, onOut: () => {}, algorithmShown: () => false, onRecord, onTakeBack }
    const { result, rerender } = renderHook(({ active }) => useRemoteCases({ ...shared, ...options, active }), { initialProps: { active: true } })
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await turn('R F')
    now += OUT_OF_PLAN_MS
    await act(async () => { await vi.advanceTimersByTimeAsync(OUT_OF_PLAN_MS) })
    await act(async () => rerender({ active: false }))
    await lose(() => rerender({ active: false }))
    await act(async () => rerender({ active: true }))
    expect(kept).toHaveLength(0)
    expect(result.current).toMatchObject({ isOut: false, results: [] })
  })

  it('takes back the miss of a covered case, and with it what it did to the case', async () => {
    const onBack = vi.fn((id: string, _before: AlgorithmRecord) => onTakeBack(id))
    const { result, rerender } = remote({ isCovered: true, onTakeBack: onBack })
    const { record } = result.current.remote!
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await turn('R F')
    now += OUT_OF_PLAN_MS
    await act(async () => { await vi.advanceTimersByTimeAsync(OUT_OF_PLAN_MS) })
    expect(kept).toHaveLength(1)
    expect(result.current.isOut).toBe(true)
    await lose(rerender)
    expect(kept).toHaveLength(0)
    expect(result.current).toMatchObject({ isOut: false, startedAt: undefined, results: [] })
    expect(result.current.remote?.record.id).toBe(record.id)
    expect(onBack.mock.calls[0][1]).toMatchObject({ id: record.id, mastery: cases.find(({ id }) => id === record.id)!.mastery })
  })

  it('starts a case with a target time over', async () => {
    const onDone = vi.fn()
    const pose = { current: new Pose('') }
    const { result, rerender } = renderHook(() => useCaseAttempt({ ...shared, pose, puzzle, cube: true, onDone }))
    act(() => result.current.begin(cases[0]))
    const moves = way(cases[0].algorithm)
    await turn(moves.split(' ').slice(0, 5).join(' '))
    await lose(rerender)
    expect(result.current.state).toMatchObject({ record: cases[0], moves: [] })
    expect(result.current.state?.recognizedAt).toBeUndefined()
    await turn(moves)
    expect(onDone).toHaveBeenCalledOnce()
    const [done] = onDone.mock.calls[0]
    expect(done.success).toBe(true)
    expect(done.endedAt - done.recognizedAt).toBeLessThan(6000)
  })

  it('leaves the gap and the case it cut out of the time of a run', async () => {
    const { result, rerender } = remote({ isRun: true })
    await waitFor(() => expect(result.current.run).toBeDefined())
    const solve = async () => { const moves = way(result.current.remote!.record.algorithm); await turn(moves); now += 1000; return moves.split(' ').length }
    const first = await solve()
    const { startedAt } = result.current.run!
    now += 500
    await turn('R')
    await lose(rerender)
    expect(result.current.run!.results).toHaveLength(1)
    const second = await solve()
    const { endedAt, startedAt: moved } = result.current.run!
    expect(moved).toBeGreaterThan(startedAt! + 20_000)
    expect(endedAt! - moved!).toBeLessThan((first + second) * 200 + 1000)
  })
})
