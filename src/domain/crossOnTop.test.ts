import { expect, it } from 'vitest'
import { simulateCfopSolve } from './cfopSimulation'
import { segmentCfop } from './reconstruction'

const OVER: Record<string, string> = { U: 'D', D: 'U', L: 'R', R: 'L', F: 'F', B: 'B' }
const over = (alg: string) => alg.split(/\s+/).filter(Boolean).map((move) => (OVER[move[0]] ?? move[0]) + move.slice(1)).join(' ')

/** A cube reports white on top however it is held, so a white cross arrives with the cross on the upper side. */
it('reads the same solve the same way whether the cross is reported below or on top', async () => {
  const { scramble, events } = await simulateCfopSolve('alpha')
  const below = await segmentCfop(scramble, events)
  const onTop = await segmentCfop(over(scramble), events.map((event) => ({ ...event, move: over(event.move) })))
  const told = (stages: typeof below) => stages.map(({ name, caseId, slot, turns, neededTurns, optimalMoveCount }) => ({ name, caseId, slot, turns, neededTurns, optimalMoveCount }))
  expect(events.every((event) => /^[URFDLB]/.test(event.move))).toBe(true)
  expect(below.filter((stage) => stage.name.startsWith('F2L') && stage.caseId).length).toBeGreaterThan(1)
  expect(told(onTop)).toEqual(told(below))
  for (const stage of below.filter((entry) => entry.neededTurns !== undefined && entry.name !== 'Cross')) expect(stage.neededTurns).toBeGreaterThan(0)
}, 60_000)

/** A look before the last turn of the top is no stop inside the algorithm. */
it('ends the PLL before the last turn of the top, whichever way up the cross is reported', async () => {
  const solution = "F R' D2 L U R U' R' U' L' U L U L U' L' U' R' U R R U R' U R U2 R' R U R' U' R' F R2 U' R' U' R U R' F' U".split(' ')
  const undone = [...solution].reverse().map((move) => (move.endsWith("'") ? move[0] : move.endsWith('2') ? move : `${move}'`)).join(' ')
  const events = solution.map((move, index) => ({ move, timestamp: index * 100 + (index === solution.length - 1 ? 700 : 0) }))
  const below = await segmentCfop(undone, events)
  const onTop = await segmentCfop(over(undone), events.map((event) => ({ ...event, move: over(event.move) })))
  const told = (stages: typeof below) => stages.map(({ name, caseId, startEvent, endEvent, recognitionMs, executionMs }) => ({ name, caseId, startEvent, endEvent, recognitionMs, executionMs }))
  expect(told(below).slice(-2)).toEqual([{ name: 'PLL', caseId: 'pll-t', startEvent: 27, endEvent: 40, recognitionMs: 100, executionMs: 1300 }, { name: 'AUF', caseId: undefined, startEvent: 41, endEvent: 41, recognitionMs: 800, executionMs: 0 }])
  expect(told(onTop)).toEqual(told(below))
}, 60_000)

const AROUND_Y: Record<string, string> = { U: 'U', D: 'D', F: 'L', L: 'B', B: 'R', R: 'F' }

/** `y` brings the right side to the front, so what was turned as R is turned as F after it. */
it('knows a pair again after the cube was turned round between two pairs, and names its colours right', async () => {
  const { scramble, events } = await simulateCfopSolve('beta')
  const plain = await segmentCfop(scramble, events)
  const from = plain.find((stage) => stage.name === 'F2L 2')!.endEvent + 1
  const turned = [...events.slice(0, from), { ...events[from], move: 'y' }, ...events.slice(from).map((event) => ({ ...event, move: AROUND_Y[event.move[0]] + event.move.slice(1) }))]
  const round = await segmentCfop(scramble, turned)
  const colours = (stages: typeof plain) => stages.filter((stage) => stage.name.startsWith('F2L')).map((stage) => stage.slotColours?.map((colour) => colour.name).sort().join())
  const read = (stages: typeof plain) => stages.map(({ name, turns, neededTurns }) => ({ name, turns, neededTurns }))
  expect(colours(round)).toEqual(colours(plain))
  expect(read(round).slice(0, 5)).toEqual(read(plain).slice(0, 5))
  const named = colours(round).filter(Boolean)
  expect(named.length).toBeGreaterThan(1)
  expect(new Set(named).size).toBe(named.length)
}, 60_000)
