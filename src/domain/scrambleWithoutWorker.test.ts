import { expect, it, vi } from 'vitest'
import { Alg } from 'cubing/alg'
import { generateScramble, isSolvedPattern } from './scramble'
import { puzzles } from 'cubing/puzzles'

const worker = vi.hoisted(() => vi.fn((): Promise<string> => Promise.reject(new Error('Module worker instantiation failed'))))
vi.mock('cubing/scramble', () => ({ randomScrambleForEvent: worker }))

it('still makes whole random scrambles when the scramble worker could not be loaded', async () => {
  const start = (await puzzles['3x3x3'].kpuzzle()).defaultPattern()
  const made = await Promise.all(Array.from({ length: 20 }, generateScramble))
  expect(new Set(made).size).toBe(20)
  // Of 60,000 made by this solver on 29 December 2026 one had 14 turns, six had 15, the most 21.
  for (const scramble of made) {
    expect(scramble).toMatch(/^([URFDLB][2']? ?){12,22}$/)
    expect(await isSolvedPattern(start.applyAlg(new Alg(scramble)))).toBe(false)
  }
})

it('waits for a silent worker once, not at every scramble', async () => {
  vi.resetModules()
  worker.mockClear()
  worker.mockImplementation(() => new Promise(() => undefined))
  const { generateScramble: fresh } = await import('./scramble')
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const first = fresh()
  await vi.advanceTimersByTimeAsync(6000)
  expect(await first).toMatch(/^[URFDLB]/)
  expect(await fresh()).toMatch(/^[URFDLB]/)
  vi.useRealTimers()
  expect(worker).toHaveBeenCalledTimes(1)
})
