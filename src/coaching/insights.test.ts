import { expect, it } from 'vitest'
import type { SolveRecord } from '../domain/models'
import { insightsFrom } from './insights'
import { readRoad } from './road'

/** Solves of single turns with a stop after every tenth one. */
const solvesAt = (turnMs: number, stopMs = 600, turns = 60) => Array.from({ length: 20 }, (_, index) => {
  let at = 0
  const moveOffsetsMs = Array.from({ length: turns }, (_, turn) => (at += turn === 0 ? 0 : turn % 10 ? turnMs : stopMs))
  return { id: `${index}`, startedAt: index * 60_000, endedAt: index * 60_000 + at, penalty: 'none', moves: moveOffsetsMs.map((_, turn) => 'RUF'[turn % 3]), moveOffsetsMs } as SolveRecord
})

it('tells slow hands about their hands, as the road does', () => {
  const solves = solvesAt(330)
  expect(readRoad(solves)?.lever).toBe('pace')
  expect(insightsFrom(solves, [])[0]).toMatchObject({ id: 'slow-hands', evidence: 'Between your stops you turn 3.4 times a second. The step to sub-20 asks for 6.0.' })
})

it('asks no hands for a speed nobody has, also when the stops alone take longer than the next step', () => {
  for (const [turnMs, stopMs, turns] of [[330, 1500, 100], [400, 600, 100], [250, 600, 50]]) {
    const [first] = insightsFrom(solvesAt(turnMs, stopMs, turns), [])
    const [now, wanted] = first.evidence.match(/\d+\.\d/g)!.map(Number)
    expect(wanted).toBeGreaterThan(now)
    expect(wanted).toBeLessThanOrEqual(7.5)
  }
})

it('says nothing about hands that are quick enough for the next step', () => {
  expect(insightsFrom(solvesAt(130), [])).toEqual([])
})
