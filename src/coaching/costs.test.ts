import { describe, expect, it } from 'vitest'
import type { SolveRecord, StageRecord } from '../domain/models'
import { caseCosts, dearestIn, sayDearest } from './costs'

const solve = (index: number) => ({ id: `s${index}`, endedAt: 1000 * index, startedAt: 0, penalty: 'none', moves: ['R'], sessionId: 'default' } as unknown as SolveRecord)
const stage = (index: number, name: string, caseId: string, look: number, turn: number, turns: number, neededTurns?: number) => ({ id: `s${index}:${name}`, solveId: `s${index}`, name, caseId, recognitionMs: look, executionMs: turn, moveCount: turns + 2, turns, neededTurns } as StageRecord)
const solves = Array.from({ length: 10 }, (_, index) => solve(index))
/** Every solve: one ordinary pair, one pair that goes the long way, an ordinary OLL. */
const stages = solves.flatMap((_, index) => [
  stage(index, 'F2L 1', 'f2l-fr-4', 300, 800, 4, 4),
  stage(index, 'F2L 2', 'f2l-br-3', 300, 800, 4, 4),
  stage(index, 'F2L 3', index % 3 ? 'f2l-bl-24' : 'f2l-fr-24', 300, 3000, 15, 9),
  stage(index, 'OLL', 'oll-27', 400, 1000, 7)
])

describe('what costs most', () => {
  it('puts the pair that goes the long way first, whatever slot it is in, and names its dearest slot', () => {
    const [first, ...rest] = caseCosts(solves, stages)
    expect(first).toMatchObject({ caseId: 'f2l-bl-24', set: 'F2L', seen: 10 })
    expect(first.turnMs).toBeGreaterThan(700)
    expect(Math.round(first.lookMs)).toBe(0)
    expect(rest.some((cost) => cost.caseId.endsWith('-24'))).toBe(false)
  })

  it('keeps looking and turning apart', () => {
    const slowToSee = stages.map((entry) => (entry.name === 'OLL' && entry.solveId < 's4' ? { ...entry, caseId: 'oll-21', recognitionMs: 1900 } : entry))
    const cost = caseCosts(solves, slowToSee).find((entry) => entry.caseId === 'oll-21')!
    expect(cost.lookMs).toBeGreaterThan(400)
    expect(Math.round(cost.turnMs)).toBe(0)
  })

  it('says nothing from few solves, nor from pairs read by the old analysis', () => {
    expect(caseCosts(solves.slice(0, 5), stages)).toEqual([])
    const old = stages.map(({ turns: _turns, neededTurns: _needed, ...rest }) => rest as StageRecord)
    expect(caseCosts(solves, old).some((cost) => cost.set === 'F2L')).toBe(false)
  })

  it('names the dearest case of one solve in words', () => {
    const dear = dearestIn(solves[9], solves, stages)!
    expect(dear.caseId).toBe('f2l-fr-24')
    expect(sayDearest(dear)).toBe('15 turns, 9 do it')
    const calm = stages.filter((entry) => !(entry.solveId === 's9' && entry.name === 'F2L 3'))
    expect(dearestIn(solves[9], solves, calm)).toBeUndefined()
    expect(sayDearest({ caseId: 'oll-21', set: 'OLL', lookMs: 1500, turnMs: 100, turns: 9 })).toBe('You looked 1.5 s longer than usual')
  })
})
