import { act, renderHook, waitFor } from '@testing-library/react'
import type { KPuzzle } from 'cubing/kpuzzle'
import { puzzles } from 'cubing/puzzles'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { PLAIN_INSERTS, heldCase, savedHeld, sayHeld, type HeldCase } from '../../../coaching/heldDrill'
import { caseRecords } from '../../../coaching/run/caseRecords'
import { f2lCatalogue } from '../../../domain/f2lCatalogue'
import type { TrainerAttempt } from '../../../domain/models'
import { reachesGoal, tokens } from '../cases/caseState'
import { Pose } from './pose'
import { useHeld } from './useHeld'

const hands = vi.hoisted(() => ({ handle: {} as object | undefined, dropped: true, listeners: new Set<(resolved: { rawMoves: Array<{ move: string }> }) => void>(), turn(resolved: { rawMoves: Array<{ move: string }> }) { for (const listener of [...this.listeners]) listener(resolved) } }))
vi.mock('../../../device/CubeConnection', () => ({
  subscribeResolvedMoves: (listener: typeof hands.turn) => { hands.listeners.add(listener); return () => { hands.listeners.delete(listener) } },
  useOptionalCubeConnection: () => ({ handle: hands.handle }),
  wasDropped: () => hands.dropped
}))

let puzzle: KPuzzle
beforeAll(async () => { puzzle = await puzzles['3x3x3'].kpuzzle() })
const recordOf = (id: string) => caseRecords([id], []).get(id)!

describe('a way without turning round', () => {
  it('exists for every pair in every slot', () => {
    for (const { slot, caseNumber } of f2lCatalogue) {
      const record = recordOf(`f2l-${slot.toLowerCase()}-${caseNumber}`)
      const { record: held } = heldCase(puzzle, record, [])
      expect(held.algorithm).not.toMatch(/[xyz]/)
      expect(reachesGoal(puzzle, record, tokens(held.algorithm)), record.id).toBe(true)
      expect(reachesGoal(puzzle, held, tokens(held.algorithm)), record.id).toBe(true)
    }
  })

  it('is the solver\'s own when that solves the case and is not much longer, whatever way the top lay', () => {
    const record = recordOf('f2l-fr-36')
    const own = heldCase(puzzle, record, ["R U R' U R U R'", "U2 F' U' F U' R U R'"])
    expect(own.isOwn).toBe(true)
    expect(own.record.algorithm).toMatch(/F' U' F U' R U R'$/)
    expect(heldCase(puzzle, record, ["R U R' U R U R'"]).isOwn).toBe(false)
  })
})

describe('pairs held still', () => {
  let now = 0
  let yaw = 0
  /** How the cube lay when the pair came up. Which side is which in the hands goes by that. */
  let shownYaw = 0
  let kept: TrainerAttempt[] = []
  let contact = (_: object | undefined) => {}
  const pose = { current: new Pose('') }
  const lie = (to: number) => { while (yaw !== to) { yaw += Math.sign(to - yaw) * Math.min(15, Math.abs(to - yaw)); const half = yaw * Math.PI / 360; pose.current.feel({ x: 0, y: 0, z: Math.sin(half), w: Math.cos(half) }) } }
  const turn = (moves: string[]) => act(async () => { for (const move of moves) for (const quarter of move.endsWith('2') ? [move[0], move[0]] : [move]) { now += 150; hands.turn({ rawMoves: [{ move: quarter }] }) } })
  const cases = (): HeldCase[] => PLAIN_INSERTS.slice(0, 6).map((id) => heldCase(puzzle, recordOf(id), [])).filter(({ record }) => !/[a-z]/.test(record.algorithm))
  const open = async (list: HeldCase[]) => {
    const { result, rerender } = renderHook(() => useHeld({ puzzle, rotation: '', pose, cases: list, active: true, onShown: () => { shownYaw = yaw }, onRecord: async (attempt) => { kept.push(attempt) }, onTakeBack: async (id) => { kept = kept.filter((attempt) => attempt.id !== id) } }))
    contact = (handle) => { hands.handle = handle; rerender() }
    await waitFor(() => expect(result.current.shown).toBeDefined())
    return result
  }
  /** Turns the way of the case on the screen, with the sides where they lay when it came up. */
  const solve = async (drill: Awaited<ReturnType<typeof open>>, round = 0) => {
    const quarters = Math.round(shownYaw / 90)
    const sides = 'FLBR'
    const named = (move: string) => (sides.includes(move[0]) ? sides[(((sides.indexOf(move[0]) + quarters) % 4) + 4) % 4] : move[0]) + move.slice(1)
    const moves = tokens(drill.current.shown!.record.algorithm).map(named)
    now += 1000
    await turn(moves.slice(0, 2))
    if (round) lie(yaw + round)
    await turn(moves.slice(2))
  }

  beforeEach(() => {
    now = 100_000
    yaw = 0
    shownYaw = 0
    kept = []
    pose.current = new Pose('')
    pose.current.feel({ x: 0, y: 0, z: 0, w: 1 })
    vi.spyOn(performance, 'now').mockImplementation(() => now)
  })
  afterEach(() => vi.restoreAllMocks())

  it('counts a pair when the cube was held still, and shows the same one again with a way when it was not', async () => {
    const list = cases()
    const drill = await open(list)
    await solve(drill)
    expect(drill.current.marks).toEqual([true])
    const second = drill.current.shown
    expect(second).toBe(list[1])
    await solve(drill, 90)
    expect(drill.current.marks).toEqual([true, false])
    expect(drill.current).toMatchObject({ shown: second, isHelped: true })
    await solve(drill)
    expect(drill.current.marks).toEqual([true, false])
    expect(drill.current.shown).not.toBe(second)
    expect(savedHeld(kept).map(({ isRound, isHelped }) => [isRound, isHelped])).toEqual([[false, false], [true, false], [false, true]])
  })

  it('lets the solver look all the way round, and take the cube up any way after it was put down', async () => {
    const drill = await open(cases())
    await solve(drill)
    lie(360)
    yaw = 0
    await solve(drill)
    now += 5000
    lie(-90)
    await solve(drill)
    expect(drill.current.marks).toEqual([true, true, true])
  })

  it('sees a turn round that was made while looking, also when it is undone before the last turn', async () => {
    const drill = await open(cases())
    lie(90)
    await solve(drill, -90)
    expect(drill.current.marks).toEqual([false])
  })

  it('judges about the side that turns out to be on top, and nothing while the gyroscope is silent', async () => {
    const drill = await open(cases())
    pose.current = new Pose('')
    await solve(drill)
    expect(kept).toHaveLength(0)
    // The cube is held with its own F on top and turned about that before the pair, then kept still.
    for (let degrees = 0; degrees <= 100; degrees += 10) pose.current.feel({ x: 0, y: -Math.sin(degrees * Math.PI / 360), z: 0, w: Math.cos(degrees * Math.PI / 360) })
    act(() => drill.current.go('again'))
    const tilted: Record<string, string> = { U: 'F', D: 'B', F: 'D', B: 'U', R: 'R', L: 'L' }
    now += 1000
    await turn(tokens(drill.current.shown!.record.algorithm).map((move) => tilted[move[0]] + move.slice(1)))
    expect(savedHeld(kept)).toMatchObject([{ success: true, isRound: false }])
  })

  /** A new connection starts with a gyroscope that knows nothing of before. The page hears of both ends of the gap, or only a turn comes in. */
  const lose = (isTold: boolean) => {
    if (isTold) contact(undefined)
    now += 20_000
    pose.current = new Pose('')
    yaw = 0
    if (isTold) contact({})
    pose.current.feel({ x: 0, y: 0, z: 0, w: 1 })
  }

  it.each([[true, 0], [true, 90], [false, 0], [false, 90]])('does not count a pair with a gap in the connection, and shows it again (told: %s, turned round before: %s)', async (isTold, round) => {
    const drill = await open(cases())
    const { shown } = drill.current
    const moves = tokens(shown!.record.algorithm)
    await turn(moves.slice(0, 1))
    if (round) lie(round)
    await turn(moves.slice(1, 2))
    expect(drill.current.startedAt).toBeDefined()
    lose(isTold)
    if (!isTold) await turn(moves.slice(2, 3))
    expect(drill.current).toMatchObject({ shown, startedAt: undefined, marks: [] })
    expect(drill.current.remote?.turned).toEqual([])
    expect(kept).toHaveLength(0)
    await solve(drill)
    expect(drill.current.marks).toEqual([true])
    expect(savedHeld(kept)).toMatchObject([{ success: true, isRound: false }])
    expect(savedHeld(kept)[0].lookMs + savedHeld(kept)[0].ms).toBeLessThan(5000)
  })

  it('sees a turn round made while looking after the gap', async () => {
    const drill = await open(cases())
    await turn(tokens(drill.current.shown!.record.algorithm).slice(0, 2))
    lose(true)
    lie(90)
    await solve(drill)
    expect(drill.current.marks).toEqual([false])
    expect(savedHeld(kept)).toMatchObject([{ success: true, isRound: true }])
  })

  it('takes back a pair that was left when the loss is noticed after that', async () => {
    const drill = await open(cases())
    await solve(drill)
    now += 1000
    await turn(tokens(drill.current.shown!.record.algorithm).slice(0, 2))
    await act(async () => drill.current.go('next'))
    expect(drill.current.marks).toEqual([true, false])
    lose(true)
    await act(async () => {})
    expect(drill.current.marks).toEqual([true])
    expect(kept).toHaveLength(1)
  })

  it('stores nothing when the next pair is asked for during the gap', async () => {
    const drill = await open(cases())
    const { shown } = drill.current
    await turn(tokens(shown!.record.algorithm).slice(0, 2))
    pose.current = new Pose('')
    act(() => drill.current.go('next'))
    expect(drill.current.shown).not.toBe(shown)
    expect(kept).toHaveLength(0)
  })

  it('brings a pair back that was turned round for with the way already on the screen', async () => {
    const drill = await open(cases())
    act(() => drill.current.help())
    await solve(drill, 90)
    expect(drill.current.marks).toEqual([])
    expect(drill.current.last).toMatchObject({ isRound: true, isHelped: true, isAgain: false })
  })

  it('brings the turned ones first in the next round', async () => {
    const drill = await open(cases())
    const first = drill.current.shown
    await solve(drill, 90)
    await solve(drill)
    for (let pair = 1; pair < 5; pair += 1) await solve(drill)
    expect(drill.current.marks).toEqual([false, true, true, true, true])
    expect(drill.current.shown).toBe(first)
  })
})

it('says what a pair and a round came to', () => {
  const done = { success: true, isRound: false, isHelped: false, lookMs: 0, ms: 0 }
  const round = { ...done, isRound: true }
  const [once, again] = [{ isOwn: false, isAgain: false }, { isOwn: true, isAgain: true }]
  expect(sayHeld(done, undefined, once)).toBe('No rotations.')
  expect(sayHeld(done, [true, true, true, true, true], once)).toBe('No rotations in all five.')
  expect(sayHeld(done, [true, false, true, false, true], once)).toContain('in 2 of 5')
  expect(sayHeld(round, undefined, again)).toBe('Solved, but you rotated the cube. Once more, without rotating. This is your own quickest way.')
  expect(sayHeld(round, [true, true, true, true, false], { isOwn: false, isAgain: true })).toBe('Rotated or given up in 1 of 5. Once more, without rotating.')
  expect(sayHeld({ ...round, isHelped: true }, undefined, once)).toBe('Rotated. It comes back.')
  expect(sayHeld({ ...done, success: false }, undefined, { isOwn: false, isAgain: true })).toBe('Once more.')
})
