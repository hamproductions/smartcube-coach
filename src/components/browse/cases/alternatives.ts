import { Alg } from 'cubing/alg'
import type { KPattern, KPuzzle } from 'cubing/kpuzzle'
import { mergeTurns } from '../../../coaching/ownAlgorithm'
import { cubedexAllCasesForCategory, type CubedexCategory } from '../../../domain/cubedex/defaultAlgs'
import { expandNotation } from '../../../domain/cubedex/notation'
import { reorientToSolvedCenters } from '../../../domain/lastLayer'
import type { AlgorithmRecord } from '../../../domain/models'
import { casePattern, faceTurns, goalFor, patternMeetsGoal, tokens } from '../../train/cases/caseState'
import type { CaseSet } from '../../train/cases/catalogue'
import { casesIn, homeSet } from './library'

const TOP = ['', 'U', 'U2', "U'"]
const MOST = 6

/** Upstream lists that solve the same kind of case. A set that is not here has one algorithm per case. */
const LISTS: Partial<Record<CaseSet, CubedexCategory[]>> = {
  OLL: ['OLL'], '2-Look OLL': ['2-Look OLL'], PLL: ['PLL', '2-Look PLL'], F2L: ['F2L'],
  COLL: ['COLL', 'OLLCP'], OLLCP: ['OLLCP', 'COLL'], CMLL: ['CMLL', 'COLL'],
  VHLS: ['ZBLS'], ZBLS: ['VHLS', 'ZBLS']
}

const BLOCK_EDGES = [5, 7, 8, 9, 10, 11]
const LOWER_EDGES = [4, 5, 6, 7, 8, 9, 10, 11]

function cornersDone(pattern: KPattern, edgesHome: number[], edgesUp: number[]) {
  const state = reorientToSolvedCenters(pattern)
  if (!state) return false
  return TOP.some((turn) => {
    const { CORNERS, EDGES } = (turn ? state.applyMove(turn) : state).patternData
    return CORNERS.pieces.every((piece, index) => piece === index && CORNERS.orientation[index] === 0)
      && edgesHome.every((index) => EDGES.pieces[index] === index && EDGES.orientation[index] === 0)
      && edgesUp.every((index) => EDGES.orientation[index] === 0)
  })
}

/** Whether the turns leave behind everything the set promises. Each set promises a different amount. */
export function finishes(puzzle: KPuzzle, record: AlgorithmRecord, pattern: KPattern) {
  if (record.set === 'COLL' || record.set === 'OLLCP') return cornersDone(pattern, LOWER_EDGES, [0, 1, 2, 3])
  if (record.set === 'CMLL') return cornersDone(pattern, BLOCK_EDGES, [])
  if (record.set === 'WVLS') return patternMeetsGoal(puzzle, pattern, 'oriented')
  if (record.set === 'VHLS' || record.set === 'ZBLS') return patternMeetsGoal(puzzle, pattern, 'edges-oriented')
  return patternMeetsGoal(puzzle, pattern, goalFor(record))
}

const topTurn = (move: string | undefined) => move?.[0] === 'U'

/** Two spellings of the same turns share this, whatever is done to the top before and after. */
export function sameTurns(alg: string) {
  const moves = mergeTurns(faceTurns(alg))
  while (topTurn(moves[0])) moves.shift()
  while (topTurn(moves.at(-1))) moves.pop()
  return moves.join(' ')
}

const pause = () => new Promise((resolve) => setTimeout(resolve))
const AT_ONCE = 40

/** Other catalogue algorithms that solve the picture, each one tried on the cube first. */
export async function otherAlgorithms(puzzle: KPuzzle, record: AlgorithmRecord): Promise<string[]> {
  const set = homeSet(record)
  const lists = set && LISTS[set]
  if (!lists) return []
  const start = casePattern(puzzle, record)
  const starts = TOP.map((turn) => (turn ? start.applyMove(turn) : start))
  const seen = new Set([sameTurns(record.algorithm)])
  const listed = lists.flatMap((category) => cubedexAllCasesForCategory(category).map((entry) => expandNotation(entry.algorithm)))
  const candidates = [...casesIn(set).map((entry) => entry.algorithm), ...listed]
  const found: string[] = []
  for (const [index, alg] of candidates.entries()) {
    if (index % AT_ONCE === AT_ONCE - 1) await pause()
    const moves = tokens(alg)
    let change
    try { change = puzzle.algToTransformation(new Alg(moves.join(' '))) } catch { continue }
    const first = TOP.findIndex((_, turn) => finishes(puzzle, record, starts[turn].applyTransformation(change)))
    if (first < 0) continue
    const key = sameTurns(alg)
    if (!key || seen.has(key)) continue
    seen.add(key)
    found.push(mergeTurns([TOP[first], ...moves].filter(Boolean)).join(' '))
  }
  return found.sort((left, right) => faceTurns(left).length - faceTurns(right).length).slice(0, MOST)
}
