import { expect, it } from 'vitest'
import { segmentCfop } from './reconstruction'

const PAIRS = "R D' F R' D D L U R U' R' U' L' U L U L U' L' U' R' U R".split(' ')
/** What a cube reports: a half turn is two quarters. */
const quarters = (alg: string) => alg.split(' ').flatMap((move) => (move.endsWith('2') ? [move[0], move[0]] : [move]))
const inverse = (moves: string[]) => [...moves].reverse().map((move) => (move.endsWith("'") ? move[0] : `${move}'`))

/** The solve as turned, with a look of `lookMs` before the turn at `lookAt` of the last layer. */
async function read(lastLayer: string[], lookAt: number, lookMs = 900) {
  const moves = [...PAIRS, ...lastLayer]
  let at = 0
  const events = moves.map((move, index) => ({ move, timestamp: (at += index === PAIRS.length + lookAt ? lookMs : 120) }))
  const stages = await segmentCfop(inverse(moves).join(' '), events)
  return stages.find((stage) => stage.name === 'OLL')
}

const edges = quarters("F R U R' U' F'")
const corners = quarters("R U R' U R U2 R'")

it('sees that the top was done with two algorithms and a look between them', async () => {
  expect((await read([...edges, ...corners], edges.length))?.isTwoSteps).toBe(true)
}, 60_000)

it('does not take a stop inside one algorithm, or two run together, for two steps', async () => {
  expect((await read([...edges, ...corners], edges.length - 2))?.isTwoSteps).toBeUndefined()
  expect((await read([...edges, ...corners], edges.length, 120))?.isTwoSteps).toBeUndefined()
}, 60_000)
