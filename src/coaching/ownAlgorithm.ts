import { Alg } from 'cubing/alg'
import type { KPattern, KPuzzle } from 'cubing/kpuzzle'
import { casePattern, goalFor, patternMeetsGoal } from '../components/train/cases/caseState'
import { remapMoveForPlayer } from '../domain/cubedex/smartcubeParity'
import { holdPermutation } from '../domain/cubeHold'
import type { AlgorithmRecord, SolveRecord, StageRecord } from '../domain/models'
import { readableTurns, withSlices } from './readableTurns'

export type OwnAlgorithm = { algorithm: string; uses: number; others: number }

const AUF = ['', 'U', 'U2', "U'"]
const HOLDS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((base) => ['', 'y', 'y2', "y'"].map((turn) => holdPermutation([base, turn].filter(Boolean).join(' '))))
const RECENT = 40
const REPEATED = 3
const ALIGNING = 0.5

const quarters = (move: string) => (move.endsWith('2') || move.endsWith("2'") ? 2 : move.endsWith("'") ? 3 : 1)
const named = (face: string, turns: number) => `${face}${['', '', '2', "'"][turns]}`

export function mergeTurns(moves: string[]) {
  const merged: string[] = []
  for (const move of moves) {
    const previous = merged.at(-1)
    if (previous?.[0] !== move[0]) { merged.push(move); continue }
    merged.pop()
    const turns = (quarters(previous) + quarters(move)) % 4
    if (turns) merged.push(named(move[0], turns))
  }
  return merged
}

function withoutAlignment(moves: string[]) {
  let start = 0
  let end = moves.length
  while (start < end && moves[start][0] === 'U') start += 1
  while (end > start && moves[end - 1][0] === 'U') end -= 1
  return moves.slice(start, end)
}

function asSolution(puzzle: KPuzzle, starts: KPattern[], record: AlgorithmRecord, turned: string[]) {
  const readings: string[] = []
  for (const hold of HOLDS) {
    const moves = withoutAlignment(turned.map((move) => remapMoveForPlayer(move, hold)))
    if (!moves.length) continue
    const change = puzzle.algToTransformation(new Alg(moves.join(' ')))
    if (starts.some((start) => patternMeetsGoal(puzzle, start.applyTransformation(change), goalFor(record)))) readings.push(moves.join(' '))
  }
  return readings.sort()
}

const familiar = (shown: string) => shown.split("R U R'").length

function mostReadable(puzzle: KPuzzle, starts: KPattern[], record: AlgorithmRecord, readings: string[]) {
  const options = readings.flatMap((reading) => {
    const { moves, effort } = readableTurns(reading.split(' '))
    const shown = withSlices(moves).join(' ')
    const first = AUF.find((_, index) => patternMeetsGoal(puzzle, starts[index].applyAlg(new Alg(shown)), goalFor(record)))
    return first === undefined ? [] : [{ shown: [first, shown].filter(Boolean).join(' '), effort: effort + (first ? ALIGNING : 0) }]
  })
  return options.sort((left, right) => Math.round((left.effort - right.effort) * 10) || familiar(right.shown) - familiar(left.shown))[0]?.shown
}

const median = (values: number[]) => [...values].sort((left, right) => left - right)[Math.floor(values.length / 2)]

/** Read from the raw turns, tried in every hold: imported notation carries rotations the solver never made. */
export function ownAlgorithm(puzzle: KPuzzle, record: AlgorithmRecord, solves: SolveRecord[], stages: StageRecord[]): OwnAlgorithm | undefined {
  // Two algorithms with a look between them are no way of one's own for the case: the one for it is still to be learned.
  const mine = stages.filter((stage) => stage.caseId === record.id && stage.moveCount > 0 && stage.executionMs && !stage.isTwoSteps)
  if (!mine.length) return undefined
  const wanted = new Set(mine.map((stage) => stage.solveId))
  const bySolve = new Map(solves.filter((solve) => wanted.has(solve.id)).map((solve) => [solve.id, solve]))
  const recent = mine.sort((left, right) => (bySolve.get(right.solveId)?.endedAt ?? 0) - (bySolve.get(left.solveId)?.endedAt ?? 0)).slice(0, RECENT)
  const base = casePattern(puzzle, record)
  const starts = AUF.map((auf) => (auf ? base.applyMove(auf) : base))
  const read = new Map<string, string[]>()
  const used = new Map<string, number[]>()
  for (const stage of recent) {
    const turned = mergeTurns(bySolve.get(stage.solveId)?.moves.slice(stage.startEvent, stage.endEvent + 1) ?? [])
    const key = turned.join(' ')
    if (!read.has(key)) read.set(key, turned.length > 30 ? [] : asSolution(puzzle, starts, record, turned))
    const algorithm = read.get(key)?.join('|')
    if (algorithm) used.set(algorithm, [...(used.get(algorithm) ?? []), stage.executionMs!])
  }
  const repeated = [...used].filter(([, times]) => times.length >= REPEATED).sort((left, right) => median(left[1]) - median(right[1]))
  if (!repeated.length) return undefined
  const [[readings, times]] = repeated
  const algorithm = mostReadable(puzzle, starts, record, readings.split('|'))
  return algorithm ? { algorithm, uses: times.length, others: used.size - 1 } : undefined
}
