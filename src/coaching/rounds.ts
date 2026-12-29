import { SLOT_TURNED_OVER } from '../domain/crossSolver'
import { conjugateQuaternion, gyroSensorQuaternion, multiplyQuaternions, type Quaternion } from '../domain/gyro'
import type { SolveRecord, StageRecord } from '../domain/models'
import { standOf } from '../domain/stands'
import { ROUND_DEGREES, turnedRound } from '../domain/turnedRound'
import { median } from './form'
import { order, topSide } from './reading'

export type HandSlot = 'FR' | 'FL' | 'BR' | 'BL'
/** One pair of a real solve, seen from the hands. */
export type PairHeld = {
  caseId?: string
  /** The whole cube was turned round between the pair before and the end of this one. */
  isRound: boolean
  /** At one of its turns it stood another way, even if it came home before the end. */
  wasRound: boolean
  /** Where its slot lay in the hands when the pair before was done. Unknown when the hold cannot be read. */
  slot?: HandSlot
  ms: number
  /** Its turns, named by the sides as they lay in the hands at its start. */
  way: string[]
}

const FACES = 'URFDLB'
const SLOTS: HandSlot[] = ['FR', 'FL', 'BR', 'BL']

/** Two quarters of a side in a row are one half turn to a solver. */
export const joined = (moves: string[]) => moves.reduce<string[]>((all, move) => (all.at(-1) === move && !move.includes('2') ? [...all.slice(0, -1), `${move[0]}2`] : [...all, move]), [])

function readPairs(solve: SolveRecord, stages: StageRecord[]): PairHeld[] {
  const { gyro, gyroReference, moveOffsetsMs: offsets, moves } = solve
  if (!gyro?.length || !gyroReference || !offsets?.length) return []
  const pairs = stages.filter((stage) => stage.name.startsWith('F2L')).sort(order)
  const cross = stages.find((stage) => stage.name === 'Cross')
  const top = topSide(moves, pairs)
  if (!cross || (top !== 'U' && top !== 'D')) return []

  const samples = gyro.flatMap(([at, x, y, z, w]) => {
    const sensor = gyroSensorQuaternion({ x, y, z, w })
    return sensor ? [{ at, sensor }] : []
  })
  const [x, y, z, w] = gyroReference
  const reference = gyroSensorQuaternion({ x, y, z, w })
  if (!samples.length || !reference) return []
  const sampleAt = (ms: number) => samples.find(({ at }) => at >= ms) ?? samples[samples.length - 1]
  const standAt = (sensor: Quaternion) => standOf(multiplyQuaternions(conjugateQuaternion(reference), sensor))

  let before = cross.endEvent
  return pairs.flatMap((stage): PairHeld[] => {
    const from = before
    before = Math.max(before, stage.endEvent)
    if (!stage.moveCount || stage.endEvent <= from || offsets[from] === undefined || offsets[stage.endEvent] === undefined) return []
    const start = sampleAt(offsets[from]).sensor
    const roundAt = (event: number) => Math.abs(turnedRound(start, sampleAt(offsets[event]).sensor, top)) >= ROUND_DEGREES
    const stand = standAt(start)
    const inHands = (side: string) => stand[FACES.indexOf(side)]
    const reported = stage.slot && (top === 'D' ? SLOT_TURNED_OVER[stage.slot] : stage.slot)
    const sides = reported ? [...reported].map(inHands) : []
    return [{
      caseId: stage.caseId,
      isRound: roundAt(stage.endEvent),
      wasRound: Array.from({ length: stage.endEvent - from }, (_, turn) => from + 1 + turn).some(roundAt),
      // A top that is not on top means that the hold was read wrong.
      slot: inHands(top) === 'U' ? SLOTS.find((slot) => [...slot].every((side) => sides.includes(side))) : undefined,
      ms: offsets[stage.endEvent] - offsets[from],
      way: joined(moves.slice(from + 1, stage.endEvent + 1).map((move) => inHands(move[0]) + move.slice(1)))
    }]
  })
}

const known = new WeakMap<SolveRecord, PairHeld[]>()

/** The pairs of a solve that was recorded with a gyroscope, none otherwise. */
export function pairsHeld(solve: SolveRecord, stages: StageRecord[]): PairHeld[] {
  const found = known.get(solve) ?? readPairs(solve, stages)
  known.set(solve, found)
  return found
}

export type RoundCase = { caseId: string; seen: number; costMs: number }
const RECENT = 200
const CASE = /^f2l-(fr|fl|br|bl)-(\d+)$/

const recentPairs = (solves: SolveRecord[], stages: Map<string, StageRecord[]>) => solves.filter((solve) => solve.gyro && solve.penalty !== 'dnf')
  .sort((left, right) => right.endedAt - left.endedAt).slice(0, RECENT).flatMap((solve) => pairsHeld(solve, stages.get(solve.id) ?? []))

/** The case as it lay in the hands: the same number, in another slot. */
const inSlot = ({ caseId, slot }: PairHeld) => {
  const number = caseId && CASE.exec(caseId)?.[2]
  return number && slot ? `f2l-${slot.toLowerCase()}-${number}` : undefined
}

/** The cases the solver turns the cube round for, the dearest first: how much longer than a usual pair with the cube held still they took in all. */
export function roundCases(solves: SolveRecord[], stages: Map<string, StageRecord[]>): RoundCase[] {
  const pairs = recentPairs(solves, stages)
  const usual = median(pairs.filter(({ isRound }) => !isRound).map(({ ms }) => ms)) ?? 0
  const cases = new Map<string, RoundCase>()
  for (const pair of pairs) {
    const caseId = pair.isRound && inSlot(pair)
    if (!caseId) continue
    const { seen, costMs } = cases.get(caseId) ?? { seen: 0, costMs: 0 }
    cases.set(caseId, { caseId, seen: seen + 1, costMs: costMs + Math.max(0, pair.ms - usual) })
  }
  return [...cases.values()].filter(({ costMs }) => costMs > 0).sort((left, right) => right.costMs - left.costMs)
}

/** How the solver has done a case with the cube held still, the quickest first. */
export function ownWays(solves: SolveRecord[], stages: Map<string, StageRecord[]>, caseId: string): string[] {
  const ways = recentPairs(solves, stages).filter((pair) => !pair.wasRound && inSlot(pair) === caseId).sort((left, right) => left.ms - right.ms)
  return [...new Set(ways.map(({ way }) => way.join(' ')))]
}
