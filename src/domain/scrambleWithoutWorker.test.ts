import { expect, it, vi } from 'vitest'
import { Alg } from 'cubing/alg'
import { generateScramble, isSolvedPattern } from './scramble'
import { puzzles } from 'cubing/puzzles'

vi.mock('cubing/scramble', () => ({ randomScrambleForEvent: () => Promise.reject(new Error('Module worker instantiation failed')) }))

it('still makes whole random scrambles when the scramble worker could not be loaded', async () => {
  const start = (await puzzles['3x3x3'].kpuzzle()).defaultPattern()
  const made = await Promise.all(Array.from({ length: 20 }, generateScramble))
  expect(new Set(made).size).toBe(20)
  for (const scramble of made) {
    expect(scramble).toMatch(/^([URFDLB][2']? ?){15,22}$/)
    expect(await isSolvedPattern(start.applyAlg(new Alg(scramble)))).toBe(false)
  }
})
