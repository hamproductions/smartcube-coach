import 'fake-indexeddb/auto'
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { TrainerAttempt } from '../../../domain/models'
import { caseAverages, caseStats, caseTrainingStats, defaultAlgorithms } from '../../../domain/training'
import { collections } from '../../../personal/collections'
import { clearDatabase, repositories } from '../../../storage/database'
import { useCaseLibrary } from './hooks'
import { caseRunning } from './ReviewTable'
import { seededAttempt } from './testing'

const CASE = 'oll-21'
const DAY = 86_400_000
const NOW = Date.now() - 3_600_000

const attempt = (id: string, totalMs: number, endedAt: number, recordedAt?: number): TrainerAttempt => ({
  ...seededAttempt(CASE, totalMs, endedAt - totalMs), id, recordedAt
})

/** Yesterday's page had been open for an hour, today's was loaded a minute ago. */
const slowYesterday = Array.from({ length: 5 }, (_, index) => attempt(`yesterday-${index}`, 4_000, 3_600_000 + index * 10_000, NOW - DAY + index * 10_000))
const quickToday = Array.from({ length: 5 }, (_, index) => attempt(`today-${index}`, 2_500, 60_000 + index * 10_000, NOW + index * 10_000))
const stored = [...quickToday, ...slowYesterday]

describe('case averages after a page reload', () => {
  beforeEach(async () => clearDatabase())
  afterEach(async () => clearDatabase())

  it('average the attempts saved last, not the ones with the highest page clock', () => {
    expect(caseAverages(stored, CASE).ao5).toBe(2_500)
    expect(caseRunning(stored, CASE).recentMs).toBe(2_500)
    expect(caseStats(stored, CASE).ao5).toBe(2_500)
    const record = defaultAlgorithms.find((entry) => entry.id === CASE)!
    expect(caseTrainingStats([record], stored)[0].recentAverageMs).toBe(2_500)
  })

  it('count attempts without a saved time as the oldest', () => {
    const undated = slowYesterday.map(({ recordedAt: _recordedAt, ...rest }) => rest)
    expect(caseAverages([...quickToday, ...undated], CASE).ao5).toBe(2_500)
    expect(caseRunning([...quickToday, ...undated], CASE).recentMs).toBe(2_500)
  })

  it('leave the attempts and the best time as they are', () => {
    const before = structuredClone(stored)
    const running = caseRunning(stored, CASE)
    caseAverages(stored, CASE)
    expect(stored).toEqual(before)
    expect(running.bestMs).toBe(2_500)
    expect(running.tries).toBe(10)
    expect(caseStats(stored, CASE).bestTime).toBe(2_500)
  })

  it('count an attempt that was finished a moment ago as the newest', async () => {
    await Promise.all(stored.map((entry) => repositories.attempts.put(entry)))
    const { result } = renderHook(() => useCaseLibrary(undefined))
    await waitFor(() => expect(result.current.loaded).toBe(true), { timeout: 20_000 })

    const fresh = attempt('fresh', 7_500, 5_000)
    delete fresh.recordedAt
    await act(async () => { await result.current.saveAttempt(fresh) })

    expect(result.current.attempts.find(({ id }) => id === 'fresh')).toEqual(await repositories.attempts.get('fresh'))
    expect(caseRunning(result.current.attempts, CASE).recentMs).toBe(3_500)
  })

  it('are the same on a second device, which receives every attempt unchanged', async () => {
    await Promise.all(stored.map((entry) => repositories.attempts.put(entry)))
    const sent = await collections.attempts.entries!()
    await clearDatabase()
    for (const [id, content] of [...sent].reverse()) await collections.attempts.replace(id, () => ({ write: content }))

    const received = await repositories.attempts.all()
    expect(new Map(received.map((entry) => [entry.id, entry]))).toEqual(new Map(stored.map((entry) => [entry.id, entry])))
    expect(caseAverages(received, CASE).ao5).toBe(2_500)
    expect(caseRunning(received, CASE).bestMs).toBe(2_500)
  })
})
