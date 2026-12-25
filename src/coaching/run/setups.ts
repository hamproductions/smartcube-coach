import type { KPattern, KPuzzle } from 'cubing/kpuzzle'
import { caseDisplay, goalFor, patternMeetsGoal, routeToCase } from '../../components/train/cases/caseState'
import type { AlgorithmRecord } from '../../domain/models'
import { mergeTurns } from '../ownAlgorithm'

const AXES = [['U', 'D'], ['R', 'L'], ['F', 'B']]
const SUFFIXES = ['', "'", '2']
const MIX_TURNS = 12

export function mixingTurns(random: () => number = Math.random, count = MIX_TURNS) {
  const moves: string[] = []
  let axis = -1
  while (moves.length < count) {
    const next = Math.floor(random() * AXES.length)
    if (next === axis) continue
    axis = next
    moves.push(`${AXES[axis][Math.floor(random() * 2)]}${SUFFIXES[Math.floor(random() * SUFFIXES.length)]}`)
  }
  return moves
}

/** A cube that already meets the case's goal needs only the case's own setup: whatever is left above it stays, so the setup is short and the position varies. */
export async function setupForCase(puzzle: KPuzzle, record: AlgorithmRecord, from: KPattern) {
  return mergeTurns(patternMeetsGoal(puzzle, from, goalFor(record)) ? caseDisplay(puzzle, record).setup : await routeToCase(puzzle, record, from))
}
