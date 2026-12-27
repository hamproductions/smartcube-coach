import { beforeEach, expect, it, vi } from 'vitest'
import { keepScramble, takeKeptScramble } from './keptScramble'

const MADE = "R U2 F' L D2 B U' R2 F D' L2 U B' R D F2 L' U2 R' B2"
vi.mock('../domain/scramble', () => ({ generateScramble: async () => MADE }))
beforeEach(() => localStorage.clear())

it('is used once, so two visits never start with the same scramble', async () => {
  await keepScramble()
  expect(takeKeptScramble()).toBe(MADE)
  expect(takeKeptScramble()).toBeUndefined()
})

it('is thrown away when it is not a whole scramble', () => {
  localStorage.setItem('scramble.kept', "R U2 F'")
  expect(takeKeptScramble()).toBeUndefined()
  expect(localStorage.getItem('scramble.kept')).toBeNull()
})
