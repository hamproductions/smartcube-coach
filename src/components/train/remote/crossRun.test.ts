import { puzzles } from 'cubing/puzzles'
import { beforeAll, describe, expect, it } from 'vitest'
import { crossOf, type CrossStart } from '../../../coaching/crossDrill'
import { CrossRun } from './crossRun'

let run: CrossRun
let start: CrossStart
const quarters = (moves: string[]) => moves.flatMap((move) => (move.endsWith('2') ? [move[0], move[0]] : [move]))
let clock = 0
const turn = (moves: string[]) => moves.map((move) => run.turn(move, (clock += 150))).at(-1)!
const show = () => { clock += 1000; run.show(start, clock) }

beforeAll(async () => { start = await crossOf(4, async () => "R2 D L2 U' B2 U F2 D2 B2 R2 U2 F' D L' B D' R U2 F' L2") })

describe('a covered cross', () => {
  beforeAll(async () => { run = new CrossRun(await puzzles['3x3x3'].kpuzzle()) })

  it('counts once, however much is turned after it', () => {
    show()
    expect(turn(quarters(start.shortest))).toMatchObject({ to: 'next', end: { result: { isDone: true, need: 4, turns: 4, stops: 0 } } })
    expect(turn(['U', "U'"])).toEqual({})
    expect(run.stoodStill(clock + 5000)).toBeUndefined()
  })

  it('does not count once its answer was seen, also after it is covered or started again', () => {
    run.show({ ...start }, (clock += 1000))
    run.answer(clock)
    run.answer((clock += 1000))
    expect(run.phase).toBe('look')
    expect(turn(quarters(start.shortest))).toEqual({ to: 'next', end: undefined })
  })

  it('takes one stray turn for no try, and goes back to the cross before from an untouched one', () => {
    run.show({ ...start }, (clock += 1000))
    expect(turn(['R', 'L', 'L', 'L', 'L'])).toEqual({ to: 'next', end: undefined })
    run.show({ ...start }, (clock += 1000))
    expect(turn(["L'", "L'", "L'", "L'"])).toEqual({ to: 'before', end: undefined })
    run.show({ ...start }, (clock += 1000))
    expect(turn(['R', 'F', "L'", "L'", "L'", "L'"])).toMatchObject({ to: 'again', end: { result: { isDone: false } } })
  })
})
