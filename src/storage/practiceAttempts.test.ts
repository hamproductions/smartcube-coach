import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import type { PracticeAttempt } from '../domain/crossF2lPractice'
import { merge } from '../personal-sync'
import { clearDatabase, repositories } from './database'
import { readAttempts, saveAttempt } from './practiceAttempts'

const KEY = 'practice.crossF2l.attempts'
const attempt = (id: string, at: number): PracticeAttempt => ({
  id, at, pairs: 1, goalFace: 'any', face: 'D', slots: [], durationMs: 9_000, recognitionMs: null, moves: ['R', 'U'], turns: 2, scrambleTurns: 20
})
const list = (device: string, at: number) => ({ key: KEY, value: Array.from({ length: 200 }, (_, index) => attempt(`${device}-${index}`, at + index)) })

beforeEach(clearDatabase)

it('keeps the practice of two devices after the next attempt', async () => {
  const joined = merge(undefined, list('phone', 0), list('mac', 1_000), 'theirs').value as ReturnType<typeof list>
  await repositories.settings.put(joined)
  await saveAttempt(attempt('next', 2_000))
  const kept = await readAttempts()
  expect(kept).toHaveLength(401)
  const elsewhere = merge(joined, joined, { key: KEY, value: kept }, 'mine').value as ReturnType<typeof list>
  expect(elsewhere.value).toHaveLength(401)
})
