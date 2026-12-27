import { beforeEach, describe, expect, it, vi } from 'vitest'
import { currentKind, kindForSolve, setCurrentKind } from '../device/currentKind'
import type { SolveRecord, StageRecord } from './models'
import { offerForHistory, offerNow, ofKind, type SolveKind } from './solveKind'

const START = Date.UTC(2026, 11, 1)
/** `gap` is the time of a turn, `stops` how often the hands rest for `rest`. */
function solve(minute: number, { kind = 'default', gap = 140, stops = 9, rest = 800 }: { kind?: SolveKind; gap?: number; stops?: number; rest?: number } = {}) {
  let now = 0
  const moveOffsetsMs = Array.from({ length: 80 }, (_, turn) => { if (turn) now += turn <= stops ? rest : gap; return now })
  const startedAt = START + minute * 60_000
  return { id: `s${minute}`, sessionId: kind, startedAt, endedAt: startedAt + now, penalty: 'none', moves: moveOffsetsMs.map(() => 'R'), moveOffsetsMs } as unknown as SolveRecord
}
const usual = (count = 40) => Array.from({ length: count }, (_, index) => solve(index))
const oneHanded = { gap: 250, stops: 30, rest: 1000 }
const after = (solves: SolveRecord[]) => solves.at(-1)!.endedAt + 1000

describe('the kind the last solves look like', () => {
  it('offers one-handed after two in a row, not after one', () => {
    const one = [...usual(), solve(41, oneHanded)]
    expect(offerNow(one, 'default', after(one))).toBeUndefined()
    const two = [...one, solve(43, oneHanded)]
    expect(offerNow(two, 'default', after(two))).toMatchObject({ to: 'one-handed', ids: ['s41', 's43'] })
    expect(offerNow(two, 'default', after(two) + 60 * 60_000)).toBeUndefined()
    expect(offerNow(two.slice(30), 'default', after(two))).toBeUndefined()
  })

  it('offers to go back when both hands are on the cube again', () => {
    const solves = [...usual(), solve(41, { ...oneHanded, kind: 'one-handed' }), solve(43, { kind: 'one-handed' }), solve(44, { kind: 'one-handed' })]
    expect(offerNow(solves, 'one-handed', after(solves))).toMatchObject({ to: 'default', ids: ['s43', 's44'] })
    expect(offerNow(solves.slice(0, -1), 'one-handed', after(solves))).toBeUndefined()
  })

  it('names the whole run when the answer comes late, both ways', () => {
    const eight = [...usual(), solve(40), ...Array.from({ length: 8 }, (_, index) => solve(42 + index * 2, oneHanded))]
    expect(offerNow(eight, 'default', after(eight))?.ids).toHaveLength(8)
    const back = [...usual(), solve(41, { ...oneHanded, kind: 'one-handed' }), ...Array.from({ length: 5 }, (_, index) => solve(43 + index, { kind: 'one-handed' }))]
    expect(offerNow(back, 'one-handed', after(back))?.ids).toEqual(['s43', 's44', 's45', 's46', 's47'])
  })

  it('goes back over a slower solve in between, but never over a one-handed one', () => {
    const slower = { gap: 170, stops: 13, rest: 900 }
    const solves = [...usual(), solve(41, { ...oneHanded, kind: 'one-handed' }), solve(43, { kind: 'one-handed' }), solve(44, { ...slower, kind: 'one-handed' }), solve(45, { kind: 'one-handed' }), solve(46, { kind: 'one-handed' })]
    expect(offerNow(solves, 'one-handed', after(solves))?.ids).toEqual(['s43', 's44', 's45', 's46'])
  })

  it('is quiet after a no until the next sitting', () => {
    const solves = [...usual(), ...Array.from({ length: 6 }, (_, index) => solve(41 + index * 2, oneHanded))]
    expect(offerNow(solves, 'default', after(solves), new Set(['s41', 's43']))).toBeUndefined()
    const evening = [...solves, solve(400, oneHanded), solve(402, oneHanded)]
    expect(offerNow(evening, 'default', after(evening), new Set(['s41', 's43']))?.ids).toEqual(['s400', 's402'])
  })

  it('asks about slow practice only after five that turn much slower', () => {
    const slower = (gap: number) => [...usual(), ...Array.from({ length: 5 }, (_, index) => solve(41 + index, { gap }))]
    expect(offerNow(slower(180), 'default', after(slower(180)))).toMatchObject({ to: 'slow', ids: ['s41', 's42', 's43', 's44', 's45'] })
    expect(offerNow(slower(150), 'default', after(slower(150)))).toBeUndefined()
    expect(offerNow(slower(180).slice(0, -1), 'default', after(slower(180)))).toBeUndefined()
  })

  it('finds one-handed solves of the past, and never names one again after a no', () => {
    const solves = [...usual(), solve(50, oneHanded), solve(52, oneHanded), ...Array.from({ length: 5 }, (_, index) => solve(60 + index)), solve(70, oneHanded), solve(80), solve(190, oneHanded), solve(192, oneHanded)]
    expect(offerForHistory(solves)?.ids).toEqual(['s50', 's52', 's190', 's192'])
    expect(offerForHistory(solves, new Set(['s50', 's52']))?.ids).toEqual(['s190', 's192'])
    const more = [...solves, solve(194, oneHanded), solve(196, oneHanded)]
    expect(offerForHistory(more, new Set(['s50', 's52', 's190', 's192']))).toBeUndefined()
  })
})

it('never mixes the stages of two kinds', () => {
  const solves = [solve(1), solve(2, { kind: 'slow' }), solve(3, { kind: 'one-handed' })]
  const stages = solves.map(({ id }) => ({ id: `${id}-cross`, solveId: id }) as StageRecord)
  expect(ofKind(solves, stages).stages.map(({ solveId }) => solveId)).toEqual(['s1'])
  expect(ofKind(solves, stages, 'one-handed')).toEqual({ solves: [solves[2]], stages: [stages[2]] })
})

describe('the kind that is set', () => {
  beforeEach(() => { localStorage.clear(); vi.useRealTimers() })

  it('stays while solves keep coming, and is normal again after a break', () => {
    vi.useFakeTimers({ now: START })
    setCurrentKind('one-handed')
    for (let solved = 0; solved < 3; solved += 1) {
      vi.advanceTimersByTime(40 * 60_000)
      expect(kindForSolve()).toBe('one-handed')
    }
    vi.advanceTimersByTime(46 * 60_000)
    expect(currentKind()).toBe('default')
    expect(kindForSolve()).toBe('default')
  })

  it('is normal when the stored value makes no sense', () => {
    localStorage.setItem('solve.kind', '{"kind":"feet","at":1e15}')
    expect(currentKind()).toBe('default')
    localStorage.setItem('solve.kind', 'x')
    expect(currentKind()).toBe('default')
  })
})
