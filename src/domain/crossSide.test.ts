import { expect, it } from 'vitest'
import { simulateCfopSolve } from './cfopSimulation'
import { namesFor, renamed } from './crossSide'
import type { StageRecord } from './models'
import { segmentCfop } from './reconstruction'

const told = (stages: StageRecord[]) => stages.map(({ name, caseId, slot, turns, neededTurns, recognitionMs, executionMs }) => ({ name, caseId, slot, turns, neededTurns, recognitionMs, executionMs }))
const colours = (stages: StageRecord[]) => new Set(stages.flatMap((stage) => stage.slotColours?.map(({ name }) => name) ?? []))

/** The names that turn a yellow cross into one on another side, undone by `namesFor`. */
const onto = (side: 'F' | 'R') => Object.fromEntries(Object.entries(namesFor(side)!).map(([real, name]) => [name, real])) as Parameters<typeof renamed>[1]

it.each([['green', 'F', ['orange', 'red', 'white', 'yellow']], ['red', 'R', ['blue', 'green', 'white', 'yellow']]] as const)('reads a %s cross like a yellow one', async (_, side, besides) => {
  const { scramble, events } = await simulateCfopSolve('alpha')
  const yellow = await segmentCfop(scramble, events)
  const moved = events.map((event) => ({ ...event, move: renamed(event.move, onto(side)) }))
  const stages = await segmentCfop(renamed(scramble, onto(side)), moved)
  expect(told(stages)).toEqual(told(yellow))
  expect([...colours(stages)].sort()).toEqual(besides)
  expect(stages[0].notation?.split(' ')[0]).toBe(moved[0].move)
}, 60_000)
