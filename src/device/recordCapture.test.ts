import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ANALYSIS_VERSION, PENDING_ANALYSIS } from '../domain/models'
import { clearDatabase, repositories, setPenalty } from '../storage/database'
import { reanalyseStoredSolves } from '../storage/reanalyseSolves'
import { getUnsaved, saveUnsaved } from '../storage/saveSolve'
import { recordCompletedCapture, subscribeSolveSaved, toWallClock } from './recordCapture'
import type { CompletedCapture } from './capture'

// This is the only path that persists a captured solve, and it runs from the connection
// provider rather than from a page, so nothing else covers it.
const capture = (): CompletedCapture => ({
  scramble: "R U R' U'",
  moves: ['U', 'R', "U'", "R'"],
  events: [
    { move: 'U', timestamp: 1_000 },
    { move: 'R', timestamp: 1_200 },
    { move: "U'", timestamp: 1_500 },
    { move: "R'", timestamp: 1_900 }
  ],
  startedAt: 1_000,
  endedAt: 1_900,
  penalty: 'none'
})

describe('recordCompletedCapture', () => {
  beforeEach(clearDatabase)
  afterEach(clearDatabase)

  it('persists the capture as a state-verified cube solve with its stages', async () => {
    const record = await recordCompletedCapture(capture())

    const stored = await repositories.solves.all()
    expect(stored).toHaveLength(1)
    expect(stored[0].id).toBe(record.id)
    expect(stored[0].source).toBe('cube')
    expect(stored[0].stateVerified).toBe(true)
    expect(stored[0].moves).toEqual(['U', 'R', "U'", "R'"])
    expect(stored[0].endedAt - stored[0].startedAt).toBe(900)

    const stages = await repositories.stages.all()
    expect(stages.length).toBeGreaterThan(0)
    for (const stage of stages) expect(stage.solveId).toBe(record.id)
  })

  it('notifies each saved-solve listener exactly once, and not after unsubscribing', async () => {
    const seen: string[] = []
    const unsubscribe = subscribeSolveSaved((solve) => seen.push(solve.id))

    const first = await recordCompletedCapture(capture())
    expect(seen).toEqual([first.id])

    unsubscribe()
    await recordCompletedCapture(capture())
    expect(seen).toEqual([first.id])
  })

  it('stores a monotonic-timestamped capture on the wall clock, not in 1970', async () => {
    // capture timestamps can come from performance.now(); stored raw, the session rail
    // showed the solve as "Thu, January 1".
    const record = await recordCompletedCapture(capture())
    const stored = (await repositories.solves.all())[0]
    expect(stored.id).toBe(record.id)
    expect(Math.abs(Date.now() - stored.endedAt)).toBeLessThan(10_000)
    expect(new Date(stored.endedAt).getFullYear()).toBeGreaterThan(2000)
    expect(stored.endedAt - stored.startedAt).toBe(900)
  })
})

describe('a solve whose window closes early', () => {
  beforeEach(clearDatabase)
  afterEach(clearDatabase)

  const storedOnce = async () => vi.waitFor(async () => {
    const [solve] = await repositories.solves.all()
    expect(solve).toBeDefined()
    return solve
  })

  it('is saved before the next scramble and its stages are ready, and gets them at the next start', async () => {
    void recordCompletedCapture(capture(), new Promise(() => undefined))
    const stored = await storedOnce()
    expect(stored.analysisVersion).toBe(PENDING_ANALYSIS)
    expect(await repositories.stages.all()).toHaveLength(0)

    expect(await reanalyseStoredSolves()).toHaveLength(1)
    const stages = await repositories.stages.forSolve(stored.id)
    expect(stages.length).toBeGreaterThan(0)
    expect(stages.reduce((total, stage) => total + (stage.recognitionMs ?? 0) + (stage.executionMs ?? 0), 0)).toBeGreaterThan(100)
    expect((await repositories.solves.get(stored.id))?.analysisVersion).toBe(ANALYSIS_VERSION)
  })

  it('keeps a penalty set, and stays deleted, while its stages are still being worked out', async () => {
    let goOn = () => {}
    const recording = recordCompletedCapture(capture(), new Promise<void>((resolve) => { goOn = resolve }))
    const first = await storedOnce()
    await setPenalty(first.id, '+2')
    goOn()
    await recording
    expect(await repositories.solves.get(first.id)).toMatchObject({ penalty: '+2', analysisVersion: ANALYSIS_VERSION })

    await clearDatabase()
    const second = recordCompletedCapture(capture(), new Promise<void>((resolve) => { goOn = resolve }))
    await repositories.solves.remove((await storedOnce()).id)
    goOn()
    await second
    expect(await repositories.solves.all()).toHaveLength(0)
    expect(await repositories.stages.all()).toHaveLength(0)
  })

  it('is saved even when the next scramble cannot be made', async () => {
    const record = await recordCompletedCapture(capture(), Promise.reject(new Error('no scramble')))
    expect((await repositories.stages.forSolve(record.id)).length).toBeGreaterThan(0)
  })

  it('stays in memory when the storage refuses it, and can be saved again', async () => {
    const refused = vi.spyOn(repositories.solves, 'put').mockRejectedValueOnce(new Error('The quota has been exceeded'))
    await expect(recordCompletedCapture(capture())).rejects.toThrow('quota')
    refused.mockRestore()
    expect(getUnsaved()).toMatchObject({ reason: 'The quota has been exceeded', solves: [{ moves: ['U', 'R', "U'", "R'"] }] })
    expect(await repositories.solves.all()).toHaveLength(0)

    expect(await saveUnsaved()).toHaveLength(1)
    expect(getUnsaved().solves).toHaveLength(0)
    expect(await repositories.solves.all()).toHaveLength(1)
  })
})

describe('toWallClock', () => {
  it('leaves a genuine wall-clock pair untouched', () => {
    const startedAt = Date.now() - 5_000
    const endedAt = Date.now()
    expect(toWallClock(startedAt, endedAt)).toEqual({ startedAt, endedAt })
  })

  it('rebases when either end is monotonic, preserving the measured duration', () => {
    // Two clocks in one pair cannot produce a real duration; it is clamped rather than
    // stored as the decades-long span the subtraction would give.
    const mixed = toWallClock(5_000, Date.now())
    expect(mixed.endedAt - mixed.startedAt).toBeLessThanOrEqual(60 * 60 * 1000)
    expect(new Date(mixed.startedAt).getFullYear()).toBeGreaterThan(2000)

    const monotonic = toWallClock(1_000, 3_500)
    expect(monotonic.endedAt - monotonic.startedAt).toBe(2_500)
    expect(new Date(monotonic.startedAt).getFullYear()).toBeGreaterThan(2000)
  })
})
