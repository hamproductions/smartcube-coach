import { expect, it } from 'vitest'
import type { StageRecord } from './models'
import { badgeFor } from './stageBadge'

const stage = (over: Partial<StageRecord>) => ({ id: 'a', solveId: 's', name: 'OLL', moveCount: 9, recognitionMs: 300, executionMs: 2_000, ...over }) as StageRecord

it('calls a long stop inside a step a fumble, and not a long look before it', () => {
  expect(badgeFor(stage({ longestPauseMs: 1_200 }))?.label).toBe('Fumble')
  expect(badgeFor(stage({ longestPauseMs: 1_200, recognitionMs: 1_200 }))).toBeUndefined()
})
