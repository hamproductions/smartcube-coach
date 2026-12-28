import type { KPuzzle } from 'cubing/kpuzzle'
import { puzzles } from 'cubing/puzzles'
import { beforeAll, describe, expect, it } from 'vitest'
import { isEasyFirst, pairsAttempt, pairsStart, passedBy, savedPairs, sayPairs, type PairsStart } from '../../../coaching/pairsDrill'
import { isCrossDone, mixedCube } from '../../../coaching/crossDrill'
import { openPairs } from '../../../domain/openPairs'
import { GRIPS, throughGrip, type Grip } from './grips'
import { PairsRun } from './pairsRun'

let puzzle: KPuzzle
let clock = 0
beforeAll(async () => { puzzle = await puzzles['3x3x3'].kpuzzle() })

/** Four pairs taken out one after the other: turned back in this order they go in again. */
const WAYS = [["L'", "U'", 'L'], ['R', 'U', "R'"], ['L', 'U', "L'"], ["R'", "U'", 'R']]
const inverse = (moves: string[]) => [...moves].reverse().map((move) => (move.endsWith("'") ? move[0] : `${move}'`))
const START: PairsStart = { setup: [...WAYS].reverse().flatMap((way) => inverse(way)).join(' ') }

const play = (run: PairsRun, ways: string[][], grip: Grip = GRIPS[0], before = 200) => ways.flatMap((way) => way.map((move, index) => {
  const held = `${'URFDLB'[grip.indexOf(move[0])]}${move.slice(1)}`
  expect(throughGrip(held, grip)).toBe(move)
  return run.turn(held, (clock += index ? 100 : before))
})).at(-1)!

describe('four pairs', () => {
  it('starts from a finished cross with something to choose', async () => {
    const start = await pairsStart()
    const cube = await mixedCube(start.setup)
    const open = openPairs(cube)
    expect(isCrossDone(cube)).toBe(true)
    expect(open).toHaveLength(4)
    expect(new Set(open.map(({ isEasy }) => isEasy)).size).toBe(2)
  }, 30_000)

  it('notes each pair with its turns and the standing before it, and ends with the fourth, however the cube is held', () => {
    for (const grip of [GRIPS[0], GRIPS[2]]) {
      const run = new PairsRun(puzzle)
      run.show(START, (clock += 5000))
      const { to, end } = play(run, WAYS, grip, 700)
      expect(to).toBe('next')
      expect(end?.result).toMatchObject({ isDone: true })
      expect(end?.result.pairs.map(({ turns }) => turns)).toEqual([3, 3, 3, 3])
      expect(end?.result.pairs.slice(1).map(({ waitMs }) => waitMs)).toEqual([700, 700, 700])
      expect(end?.moves).toEqual(WAYS.flat())
      expect(run.turn('U', (clock += 900))).toEqual({})
    }
  })

  it('says when a stuck pair was taken while an easy one was open, and where', () => {
    const run = new PairsRun(puzzle)
    run.show(START, (clock += 5000))
    const { end } = play(run, WAYS)
    const start = puzzle.defaultPattern().applyAlg(START.setup)
    const expected: number[] = []
    let cube = start
    for (const [index, way] of WAYS.entries()) {
      const open = openPairs(cube)
      cube = cube.applyAlg(way.join(' '))
      const left = openPairs(cube).map(({ slot }) => slot)
      const taken = open.find(({ slot }) => !left.includes(slot))!
      if (!taken.isEasy && open.some(({ isEasy }) => isEasy)) expected.push(index * 3)
    }
    expect(end!.result.pairs.flatMap(({ passed }) => (passed ? [passed.after] : []))).toEqual(expected)
    expect(isEasyFirst(end!.result)).toBe(expected.length === 0)
  })

  const quick = (run: PairsRun, moves: string, gap = 100) => moves.split(' ').map((move) => run.turn(move, (clock += gap)))

  it('is not led astray by a cross and a pair that show up in another hold by chance', () => {
    const run = new PairsRun(puzzle)
    for (let cube = 0; cube < 2; cube += 1) {
      run.show(START, (clock += 5000))
      expect(play(run, WAYS).to).toBe('next')
    }
    run.show({ setup: "L' U' L U' L U L' U' R U R' U' L U L' U R' U' R U' L U' L' U" }, (clock += 5000))
    const turns = "U' L U L' U R' U R U' L U' L' U R U' R' U L U' L' U L' U L"
    const { to, end } = quick(run, turns).at(-1)!
    expect(to).toBe('next')
    expect(end?.moves.join(' ')).toBe(turns)
    expect(end?.result.pairs).toHaveLength(4)
  })

  it('does not blame the solver for an easy pair that came in with the same turn', () => {
    const run = new PairsRun(puzzle)
    run.show({ setup: "L U L' U' L U' L' U R U R' U' D R U' R' U' R' U' R U L U' L' U D'" }, (clock += 5000))
    quick(run, "D U' L U L' U' R' U R U R U R' D'")
    const left = run.giveUp()!.result
    expect(left.pairs.length).toBeGreaterThan(1)
    expect(passedBy(left)).toBe(0)
    expect(left.pairs[0]).toMatchObject({ isStuck: false })
  })

  it('blames nobody for a stuck pair that came in together with the easy one', () => {
    const run = new PairsRun(puzzle)
    run.show({ setup: "R U R' U D L' U L R U' R' D'" }, (clock += 5000))
    quick(run, "D R U R' L' U' L D'")
    const { result } = run.giveUp()!
    expect(result.pairs).toMatchObject([{ isStuck: false }, { isStuck: true }])
    expect(passedBy(result)).toBe(0)
  })

  it('keeps a hold that is known when a pair shows up in another one on leaving', () => {
    const run = new PairsRun(puzzle)
    run.show(START, (clock += 5000))
    expect(play(run, WAYS).to).toBe('next')
    run.show(START, (clock += 5000))
    play(run, WAYS.slice(0, 1), GRIPS[2])
    expect(run.giveUp()?.result.pairs).toEqual([])
    run.show(START, (clock += 1000))
    quick(run, "R U R'")
    expect(run.turned).toEqual(['R', 'U', "R'"])
  })

  it('takes four turns back on an untouched cube as the wish to see, and after a turn as again', () => {
    const run = new PairsRun(puzzle)
    run.show(START, (clock += 5000))
    expect(quick(run, "R' R' R' R'").at(-1)).toEqual({ to: 'look', end: undefined })
    run.show(START, (clock += 5000))
    expect(quick(run, "R U L' L' L' L'").at(-1)).toMatchObject({ to: 'again', end: { result: { isDone: false } } })
  })

  it('counts a cube that was left, once, and not one stray turn', () => {
    const run = new PairsRun(puzzle)
    run.show(START, (clock += 5000))
    run.turn('R', (clock += 100))
    expect(run.giveUp()).toBeUndefined()
    run.show(START, (clock += 1000))
    play(run, WAYS.slice(0, 2))
    expect(run.giveUp()).toMatchObject({ result: { isDone: false, pairs: [{ turns: 3 }, { turns: 3 }] } })
    expect(run.giveUp()).toBeUndefined()
  })

  it('keeps what it saves', () => {
    const pair = { turns: 7, waitMs: 600, sideMs: 900, isStuck: false }
    const result = { pairs: [pair, { ...pair, isStuck: true, passed: { pieces: ['DFR', 'FR'] as [string, string], after: 7 } }], isDone: true, lookMs: 2000, ms: 9000 }
    const [saved] = savedPairs([pairsAttempt('id', START, result, [], 0)])
    expect(saved).toMatchObject({ isDone: true, lookMs: 2000, ms: 9000, pairs: [pair, { turns: 7, isStuck: true }] })
    expect(passedBy(saved)).toBe(1)
    expect(sayPairs(result)).toBe('One time you took a stuck pair while an easy one was open. Tap the cube, or turn a side four times back, to see it. 1.8 s before the pairs.')
  })
})
