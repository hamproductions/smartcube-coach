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

describe('a cross with its first pair', () => {
  const pair = ['U', 'R', "U'", "R'"]
  const near: CrossStart = { setup: "R U R' U' F' R'", need: 2, shortest: ['R', 'F'] }
  const go = (moves: string[], gap = 150) => moves.map((move) => run.turn(move, (clock += gap))).at(-1)!
  beforeAll(async () => { run = new CrossRun(await puzzles['3x3x3'].kpuzzle()); run.isWithPair = true })

  it('uncovers after the cross, goes on until a pair is in, and tells the standing before it from the turning', () => {
    run.show(near, (clock += 1000))
    go(['R'])
    expect(run.phase).toBe('turning')
    expect(go(['F'])).toEqual({})
    expect(run.phase).toBe('pair')
    go(['U'], 900)
    expect(go(pair.slice(1))).toMatchObject({ to: 'next', end: { result: { isDone: true, isWithPair: true, pair: { isDone: true, waitMs: 900, sideMs: 1050 } } } })
  })

  it('counts a cross whose pair was left, once', () => {
    run.show({ ...near }, (clock += 1000))
    go(['R', 'F', 'B'])
    expect(run.stoodStill((clock += 11_000))).toMatchObject({ result: { isDone: true, pair: { isDone: false } } })
    expect(go(["B'", 'U', 'R', "U'", "R'"])).toEqual({ to: 'next', end: undefined })
  })

  it('does not count a cross again that was solved before its pair was left', () => {
    const again = { ...near }
    run.show(again, (clock += 1000))
    expect(go(['R', 'F', "L'", "L'", "L'", "L'"])).toMatchObject({ to: 'again', end: { result: { isDone: true } } })
    run.show(again, (clock += 1000))
    expect(go(['R', 'F'])).toEqual({})
    expect(run.giveUp()).toBeUndefined()
  })

  it('gives a cross away once, however much is turned while the next one is made', () => {
    run.show({ ...near }, (clock += 1000))
    go(['R', 'F', 'B'])
    expect(run.giveUp()).toMatchObject({ result: { isDone: true, pair: { isDone: false } } })
    expect(run.giveUp()).toBeUndefined()
    expect(go(["B'", 'U', 'R', "U'", "R'"])).toEqual({})
  })

  it('leaves for the next one with one side four times, also during the pair', () => {
    run.show({ ...near }, (clock += 1000))
    expect(go(['R', 'F', 'L', 'L', 'L', 'L'])).toMatchObject({ to: 'next', end: { result: { pair: { isDone: false } } } })
  })
})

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

  it('shows the answer on four turns back once a cross was shown again', () => {
    const again = { ...start }
    run.show(again, (clock += 1000))
    expect(turn(["L'", "L'", "L'", "L'"]).to).toBe('before')
    run.show(again, (clock += 1000), true)
    expect(turn(["L'", "L'", "L'", "L'"]).to).toBe('answer')
  })

  it('keeps the answer back after a sheet was opened over a new cross, or after one stray turn', () => {
    const fresh = { ...start }
    run.show(fresh, (clock += 1000))
    run.show(fresh, (clock += 1000))
    expect(run.back).toBe('before')
    turn(['R'])
    expect(run.stoodStill((clock += 3000))).toBeUndefined()
    expect(turn(["L'", "L'", "L'", "L'"]).to).toBe('before')
  })

  it('knows a cross again that was tried before the sheet was opened', () => {
    const tried = { ...start }
    run.show(tried, (clock += 1000))
    turn(['R', 'F'])
    run.show(tried, (clock += 1000))
    expect(run.back).toBe('answer')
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
