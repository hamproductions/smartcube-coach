import { puzzles } from 'cubing/puzzles'
import { describe, expect, it } from 'vitest'
import { optimalCrossMoves } from '../domain/crossSolver'
import { CROSS_TURNS, crossOf, edgesIn, isCrossDone, nextNeed, readTry, sayCross, type CrossTry } from './crossDrill'

const SCRAMBLES = ["B' U' L U2 F2 U2 D L' F2 L2 U R2 F2 U D2 F2 L2 D' L2 U' F'", "R2 D L2 U' B2 U F2 D2 B2 R2 U2 F' D L' B D' R U2 F' L2"]
const went = (need: number, how: 'clean' | 'stopped' | 'missed'): CrossTry => ({ need, turns: need, stops: how === 'stopped' ? 1 : 0, edges: how === 'missed' ? 2 : 4, isDone: how !== 'missed', lookMs: 1, ms: 1 })

describe('crosses to plan', () => {
  it('makes a mixed cube whose cross takes exactly the turns asked for, and knows a way that short', async () => {
    const solved = (await puzzles['3x3x3'].kpuzzle()).defaultPattern()
    for (const need of CROSS_TURNS) for (const scramble of SCRAMBLES) {
      const start = await crossOf(need, async () => scramble)
      const mixed = solved.applyAlg(start.setup)
      expect(await optimalCrossMoves(mixed)).toBe(need)
      expect(start.shortest).toHaveLength(need)
      expect(isCrossDone(mixed)).toBe(false)
      expect(isCrossDone(mixed.applyAlg(start.shortest.join(' ')))).toBe(true)
    }
  }, 60_000)

  it('counts edges that stand right to each other, wherever the bottom is turned', async () => {
    const solved = (await puzzles['3x3x3'].kpuzzle()).defaultPattern()
    expect([edgesIn(solved), edgesIn(solved.applyAlg('D')), edgesIn(solved.applyAlg('F D'))]).toEqual([4, 4, 3])
  })

  it('reads the look, the stops and half turns as one', () => {
    const moves = [['F', 5000], ['D', 5200], ['D', 5300], ['R', 6000]].map(([move, at]) => ({ move: String(move), at: Number(at) }))
    expect(readTry(moves, { need: 3, shownAt: 1000, edges: 4, isDone: true })).toEqual({ need: 3, edges: 4, isDone: true, turns: 3, stops: 1, lookMs: 4000, ms: 1000 })
  })

  it('gets longer after three in one go in a row and shorter after two that ran out of plan', () => {
    expect(nextNeed([])).toBe(4)
    expect(nextNeed([went(4, 'clean'), went(4, 'clean')])).toBe(4)
    expect(nextNeed([went(4, 'clean'), went(4, 'clean'), went(4, 'clean')])).toBe(5)
    expect(nextNeed([went(4, 'clean'), went(4, 'clean'), went(4, 'stopped'), went(4, 'clean')])).toBe(4)
    expect(nextNeed([went(4, 'missed'), went(4, 'missed')])).toBe(3)
    expect(nextNeed([went(4, 'missed'), went(4, 'clean'), went(4, 'missed')])).toBe(4)
    expect(nextNeed(Array.from({ length: 9 }, () => went(3, 'missed')))).toBe(3)
    expect(nextNeed([...CROSS_TURNS.slice(1), 7].flatMap((need) => [1, 2, 3].map(() => went(need, 'clean'))))).toBe(7)
  })

  it('keeps its length when an old cross is deleted, and learns nothing from crosses whose length was picked', () => {
    const climbed = [4, 4, 4, 5, 5, 5, 6].map((need) => went(need, 'clean'))
    expect(nextNeed(climbed)).toBe(6)
    expect(nextNeed(climbed.slice(1))).toBe(6)
    expect(nextNeed([went(4, 'clean'), ...[7, 7, 7].map((need) => ({ ...went(need, 'clean'), isPicked: true }))])).toBe(4)
  })

  it('says one thing about a cross', () => {
    expect(sayCross(went(5, 'clean'), 5)).toBe('In one go.')
    expect(sayCross(went(5, 'clean'), 6)).toBe('In one go. Now 6 turns.')
    expect(sayCross({ ...went(5, 'stopped'), turns: 8 }, 5)).toBe('You stopped once. 8 turns, 5 would do.')
    expect(sayCross(went(5, 'missed'), 5)).toBe('2 of 4 in.')
  })
})
