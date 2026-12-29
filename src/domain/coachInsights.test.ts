import { describe, expect, it } from 'vitest'
import { buildInsights } from './coachInsights'
import type { StageRecord } from './models'

const PAIRS = ['F2L 1', 'F2L 2', 'F2L 3', 'F2L 4']
/** `looks` are the waits before the four pairs in ms. */
const solve = (index: number, looks: number[]) => PAIRS.map((name, pair) => ({
  id: `${index}-${pair}`, solveId: `${index}`, name, startEvent: pair * 8, endEvent: pair * 8 + 7, recognitionMs: looks[pair], executionMs: 1000,
  moveCount: 9, turns: 8, neededTurns: 8, tps: 9, pauseCount: 1, longestPauseMs: 120, longestPauseAfter: 'D'
}) as StageRecord)
const solves = (count: number, looksOf: (index: number) => number[]) => Array.from({ length: count }, (_, index) => solve(index, looksOf(index))).flat()
const said = (stages: StageRecord[]) => buildInsights(stages).map(({ id }) => id)

describe('what the stage times are said to mean', () => {
  it('claims no habit from fewer than twelve solves', () => {
    const uneven = (index: number) => (index % 2 ? [300, 2000, 2000, 2000] : [300, 900, 900, 900])
    expect(said(solves(11, uneven))).toEqual([])
    expect(said(solves(12, uneven))).toEqual(['lookahead-collapse', 'recognition-share'])
  })

  it('does not say that looking ahead stops when the first pair is only a little quicker', () => {
    expect(said(solves(20, () => [620, 780, 780, 780]))).toEqual([])
  })

  it('says how the best quarter of the solves was', () => {
    const [share] = buildInsights(solves(20, (index) => (index < 10 ? [500, 500, 500, 500] : [1000, 1000, 1000, 1000])))
    expect(share.evidence).toBe('Your usual F2L recognition is 3.00s per solve; in your best quarter of solves it is 2.00s or less.')
  })
})
