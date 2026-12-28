import { puzzles } from 'cubing/puzzles'
import { expect, it } from 'vitest'
import { openPairs } from './openPairs'
import { segmentCfop } from './reconstruction'

/** Four pairs taken out one after the other: turned back in this order they go in again. The first has to be dug out, with easy ones open. */
const WAYS = ["L' U' L U R U' R'", "U L' U L", "U' R' U' R", "U L U L'"]
const inverse = (moves: string) => moves.split(' ').reverse().map((move) => (move.endsWith("'") ? move[0] : `${move}'`)).join(' ')
/** A last layer that is still open tells on which side the cross was. */
const LAST = "R U R' U R U U R'"
const PAIRS = [LAST, ...[...WAYS].reverse()].map(inverse).join(' ')
/** The same turns with the cube turned over: the cross is on white, which a cube reports on top. */
const over = (moves: string) => moves.replace(/[ULDR]/g, (side) => ({ U: 'D', D: 'U', L: 'R', R: 'L' })[side]!)

it('notes the easy pair that was open when a stuck one was begun, for a cross on either side', async () => {
  let cube = (await puzzles['3x3x3'].kpuzzle()).defaultPattern().applyAlg(PAIRS)
  const expected = WAYS.map((way) => {
    const open = openPairs(cube)
    cube = cube.applyAlg(way)
    const left = openPairs(cube)
    const taken = open.find(({ slot }) => !left.some((pair) => pair.slot === slot))!
    return taken.isEasy ? undefined : open.find(({ isEasy }) => isEasy)?.slot
  })
  expect(expected.some(Boolean)).toBe(true)
  for (const held of [(moves: string) => moves, over]) {
    const moves = held(`F' ${WAYS.join(' ')} ${LAST}`).split(' ')
    const stages = await segmentCfop(held(`${PAIRS} F`), moves.map((move, index) => ({ move, timestamp: index * 200 })), 'solve')
    const pairs = stages.filter(({ name }) => name.startsWith('F2L')).sort((one, other) => one.startEvent - other.startEvent)
    expect(pairs.map(({ passedEasy }) => passedEasy)).toEqual(expected)
    for (const { passedEasy, passedEasyColours } of pairs) expect(passedEasyColours?.length).toBe(passedEasy && 2)
  }
}, 60_000)

it('blames nobody for an easy pair that came in with the same turn', async () => {
  const setup = "L U L' U' L U' L' U R U R' U' D R U' R' U' R' U' R U L U' L' U D'"
  const cube = (await puzzles['3x3x3'].kpuzzle()).defaultPattern().applyAlg(setup)
  const way = "D U' L U L' U' R' U R U R U R' D'"
  const left = openPairs(cube.applyAlg(way))
  expect(openPairs(cube).length - left.length).toBeGreaterThan(1)
  const rest = inverse(`${inverse(`${setup} ${way}`)}`)
  const moves = `F' ${way} ${inverse(rest)} ${LAST}`.split(' ')
  const stages = await segmentCfop(`${inverse(LAST)} ${setup} F`, moves.map((move, index) => ({ move, timestamp: index * 200 })), 'solve')
  const [first] = stages.filter(({ name }) => name.startsWith('F2L')).sort((one, other) => one.startEvent - other.startEvent || one.name.localeCompare(other.name))
  expect(first.passedEasy).toBeUndefined()
}, 60_000)
