import { Alg } from 'cubing/alg'
import type { KPattern, KPuzzle } from 'cubing/kpuzzle'
import { isCrossDone, pairsIn } from '../../../coaching/crossDrill'
import type { AlgorithmRecord } from '../../../domain/models'
import { holdPermutation } from '../../../domain/cubeHold'
import { remapMoveForPlayer } from '../../../domain/cubedex/smartcubeParity'
import { faceTurnsOnly } from '../../../domain/faceTurnsOnly'
import { heldSetup } from '../../../domain/heldSetup'
import { reorientToSolvedCenters } from '../../../domain/lastLayer'
import { isEollCase } from '../../../domain/training'

export type CaseGoal = 'cross' | 'a-pair' | 'f2l' | 'oriented' | 'edges-oriented' | 'corners' | 'cmll' | 'l6eo' | 'solved'

const AUF = ['', 'U', 'U2', "U'"]
const LL_CORNERS = [0, 1, 2, 3]
const LL_EDGES = [0, 1, 2, 3]
const F2L_CORNERS = [4, 5, 6, 7]
const F2L_EDGES = [4, 5, 6, 7, 8, 9, 10, 11]

type Orbit = { pieces: number[]; orientation: number[] }

const inPlace = (orbit: Orbit, indices: number[]) => indices.every((index) => orbit.pieces[index] === index && orbit.orientation[index] === 0)
const oriented = (orbit: Orbit, indices: number[]) => indices.every((index) => orbit.orientation[index] === 0)

/** What a set is there to solve, so another algorithm that does it counts as well. After Cubedex, src/lib/training-goal.ts (MIT). */
const SET_GOAL: Partial<Record<string, CaseGoal>> = { COLL: 'corners', OLLCP: 'corners', WVLS: 'oriented', VHLS: 'edges-oriented', ZBLS: 'edges-oriented', CMLL: 'cmll', 'L6E-EO': 'l6eo' }

export function goalFor(record: AlgorithmRecord): CaseGoal {
  if (record.set === 'Cross') return 'cross'
  if (record.set === 'Pairs') return 'a-pair'
  if (record.set === 'F2L') return 'f2l'
  if (isEollCase(record)) return 'edges-oriented'
  if (record.set === 'OLL' && !record.id.startsWith('cubedex-')) return 'oriented'
  return SET_GOAL[record.set] ?? 'solved'
}

export function solverMove(move: string, rotation: string) {
  return remapMoveForPlayer(move, holdPermutation(rotation))
}

export const tokens = (alg: string) => alg.replace(/[()]/g, ' ').split(/\s+/).filter(Boolean)

const TOPS = ['', 'U', 'U2', "U'"] as const
export type Top = (typeof TOPS)[number]
export const anyTop = (): Top => TOPS[Math.floor(Math.random() * TOPS.length)]

/** The same case with the top turned, as a solve would show it. Its algorithm starts by turning it back. */
export function withTopTurned(record: AlgorithmRecord, top: Top): AlgorithmRecord {
  if (!top) return record
  const steps = tokens(record.algorithm.replace(/2'/g, '2'))
  /** Turning the cube round the top changes nothing about the top. */
  const round = steps.slice(0, Math.max(0, steps.findIndex((token) => !token.startsWith('y'))))
  const [first, ...rest] = steps.slice(round.length)
  const own = Math.max(0, TOPS.indexOf(first as Top))
  const turn = TOPS[(own - TOPS.indexOf(top) + 4) % 4]
  return { ...record, setup: `${record.setup} ${top}`, algorithm: (own ? [...round, turn, ...rest] : [turn, ...steps]).filter(Boolean).join(' ') }
}

export function caseDisplay(puzzle: KPuzzle | undefined, record: AlgorithmRecord) {
  const held = heldSetup(record.setup)
  const setup = faceTurns(held)
  const replay = faceTurns(record.algorithm)
  if (!puzzle) return { setup, replay }
  try {
    const shown = puzzle.defaultPattern().applyAlg(new Alg(held))
    const setupWorks = apply(puzzle.defaultPattern(), setup).isIdentical(shown)
    const replayWorks = patternMeetsGoal(puzzle, apply(shown, replay), goalFor(record))
    return { setup: setupWorks ? setup : tokens(held), replay: replayWorks ? replay : tokens(record.algorithm) }
  } catch {
    return { setup, replay }
  }
}

export function faceTurns(alg: string): string[] {
  try {
    return faceTurnsOnly(alg.replace(/[()]/g, ' ').replace(/2'/g, '2')).moves
  } catch {
    return alg.split(/\s+/).filter(Boolean)
  }
}

function normalised(pattern: KPattern) {
  return reorientToSolvedCenters(pattern) ?? pattern
}

function apply(pattern: KPattern, moves: string[]) {
  return moves.length ? pattern.applyAlg(new Alg(moves.join(' '))) : pattern
}

function f2lSolved(pattern: KPattern) {
  const { CORNERS, EDGES } = pattern.patternData
  return inPlace(CORNERS, F2L_CORNERS) && inPlace(EDGES, F2L_EDGES)
}

const cornersSolved = (pattern: KPattern) => AUF.some((auf) => inPlace(apply(pattern, auf ? [auf] : []).patternData.CORNERS, LL_CORNERS))

/** The two blocks of Roux, the corners above them and the last six edges, wherever the M slice stands. After Cubedex, src/lib/training-goal.ts (MIT). */
function rouxGoalReached(pattern: KPattern, goal: 'cmll' | 'l6eo') {
  return ['', 'x', 'x2', "x'"].some((tilt) => {
    const held = apply(normalised(pattern), tilt ? [tilt] : [])
    const { CORNERS, EDGES } = held.patternData
    if (!inPlace(CORNERS, F2L_CORNERS) || !inPlace(EDGES, [5, 7, 8, 9, 10, 11]) || !cornersSolved(held)) return false
    return goal === 'cmll' || oriented(EDGES, [0, 1, 2, 3, 4, 6])
  })
}

export function patternMeetsGoal(puzzle: KPuzzle, pattern: KPattern, goal: CaseGoal) {
  const state = normalised(pattern)
  if (goal === 'solved') return AUF.some((auf) => apply(state, auf ? [auf] : []).isIdentical(puzzle.defaultPattern()))
  if (goal === 'cmll' || goal === 'l6eo') return rouxGoalReached(pattern, goal)
  if (goal === 'cross') return isCrossDone(state)
  if (goal === 'a-pair') return isCrossDone(state) && pairsIn(state) > 0
  if (!f2lSolved(state)) return false
  if (goal === 'f2l') return true
  const { CORNERS, EDGES } = state.patternData
  if (goal === 'edges-oriented') return oriented(EDGES, LL_EDGES)
  if (goal === 'corners') return oriented(EDGES, LL_EDGES) && cornersSolved(state)
  return oriented(EDGES, LL_EDGES) && oriented(CORNERS, LL_CORNERS)
}

export function casePattern(puzzle: KPuzzle, record: AlgorithmRecord) {
  return normalised(puzzle.defaultPattern().applyAlg(new Alg(heldSetup(record.setup))))
}

export function reachesGoal(puzzle: KPuzzle, record: AlgorithmRecord, moves: string[]) {
  if (!moves.length) return false
  try {
    return patternMeetsGoal(puzzle, apply(casePattern(puzzle, record), moves), goalFor(record))
  } catch {
    return false
  }
}

export function toHoldFrame(puzzle: KPuzzle, physical: KPattern, rotation: string) {
  if (!rotation.trim()) return normalised(physical)
  const turn = puzzle.algToTransformation(new Alg(rotation))
  const back = puzzle.algToTransformation(new Alg(rotation).invert())
  return normalised(back.applyTransformation(physical.experimentalToTransformation()!).applyTransformation(turn).toKPattern())
}
