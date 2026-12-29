import { expect, it } from 'vitest'
import type { SolveRecord, StageRecord } from '../domain/models'
import { stagesBySolve } from './round'
import { ownWays, pairsHeld, roundCases } from './rounds'

type Pair = { moves: string; caseId: string; slot: StageRecord['slot']; /** Degrees the whole cube is turned round during it. */ round?: number; gap?: number }

/** A solve with the cross on the cube's own D side: the cube lies as it reports itself, and D is at the bottom. */
function made(id: string, endedAt: number, pairs: Pair[]) {
  const moves = ['R']
  const offsets = [0]
  const gyro: number[][] = []
  let yaw = 0
  const lies = (at: number) => { const half = yaw * Math.PI / 360; gyro.push([at, 0, 0, Math.sin(half), Math.cos(half)]) }
  lies(0)
  const stages = [{ name: 'Cross', startEvent: 0, endEvent: 0, moveCount: 1 }, ...pairs.map((pair, index) => {
    const startEvent = moves.length
    const turns = pair.moves.split(' ')
    turns.forEach((move, turn) => {
      offsets.push(offsets.at(-1)! + (pair.gap ?? 100))
      moves.push(move)
      if (pair.round && turn < 3) yaw += pair.round / 3
      lies(offsets.at(-1)!)
    })
    return { name: `F2L ${index + 1}`, startEvent, endEvent: moves.length - 1, moveCount: turns.length, caseId: pair.caseId, slot: pair.slot }
  })].map((stage) => ({ ...stage, id: `${id}-${stage.name}`, solveId: id }) as StageRecord)
  return { solve: { id, sessionId: 'default', source: 'cube', penalty: 'none', startedAt: endedAt - 10_000, endedAt, moves, moveOffsetsMs: offsets, gyro, gyroReference: [0, 0, 0, 1] } as unknown as SolveRecord, stages }
}

const still = "U U U R U R' U U U"
const solves = [
  made('one', 1000, [
    { moves: still, caseId: 'f2l-fr-4', slot: 'FR' },
    { moves: "U L' U' L U L' U' L", caseId: 'f2l-fl-3', slot: 'FL', round: 90, gap: 400 },
    { moves: "U B U B' U U", caseId: 'f2l-br-4', slot: 'BR' },
    { moves: "U U L U L' U", caseId: 'f2l-bl-4', slot: 'BL' }
  ])
]

it('finds the pairs the cube was turned round for, the slot in the hands, and the turns as the hands made them', () => {
  const [{ solve, stages }] = solves
  const pairs = pairsHeld(solve, stages)
  expect(pairs.map(({ isRound }) => isRound)).toEqual([false, true, false, false])
  expect(pairs.slice(0, 2).map(({ slot }) => slot)).toEqual(['FR', 'FL'])
  // A quarter turn round later every slot has moved on by one, and so have the names of the sides.
  const [, , third, fourth] = pairs
  expect(new Set([third.slot, fourth.slot]).size).toBe(2)
  expect(third.slot).not.toBe('BR')
  expect(third.way.some((move) => move[0] === 'B')).toBe(false)
  expect(pairs[0].way.join(' ')).toBe("U2 U R U R' U2 U")
})

it('names the dearest case in the slot of the hands, and the solver\'s own ways held still, the quickest first', () => {
  const slower = made('two', 2000, [{ moves: "U U R U R' U U", caseId: 'f2l-fr-4', slot: 'FR', gap: 60 }, { moves: 'U U U U U U U U', caseId: 'f2l-fr-9', slot: 'FR', round: -90, gap: 90 }])
  const all = [...solves, slower]
  const grouped = stagesBySolve(all.flatMap(({ stages }) => stages))
  const records = all.map(({ solve }) => solve)
  const [dearest] = roundCases(records, grouped)
  expect(dearest).toMatchObject({ caseId: 'f2l-fl-3', seen: 1 })
  expect(ownWays(records, grouped, 'f2l-fr-4')).toEqual(["U2 R U R' U2", "U2 U R U R' U2 U"])
})

it('says nothing without a gyroscope', () => {
  const [{ solve, stages }] = solves
  expect(pairsHeld({ ...solve, gyro: undefined }, stages)).toEqual([])
})
