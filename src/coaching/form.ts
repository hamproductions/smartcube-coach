import type { SolveRecord, StageRecord } from '../domain/models'
import { STOP_MS } from './reading'

export type Form = { solves: number; seconds: number; pauseMs: number; turns: number; pace: number }

const RECENT = 100
const ENOUGH = 12
const PACE_SAMPLE = 1000
const CASE_ENOUGH = 8

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
export const median = (values: number[]) => {
  const sorted = [...values].sort((left, right) => left - right)
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0
}

/** Turns as a solver counts them: two quarters of one face in a row are one half turn. */
export function countTurns(moves: string[]) {
  let count = 0
  let open = ''
  for (const move of moves) {
    if (move === open) { open = ''; continue }
    count += 1
    open = move.endsWith('2') ? '' : move
  }
  return count
}

const timed = (solves: SolveRecord[]) => solves
  .filter((solve) => solve.penalty !== 'dnf' && (solve.moveOffsetsMs?.length ?? 0) > 10)
  .sort((left, right) => right.endedAt - left.endedAt)

export function readForm(solves: SolveRecord[], count = RECENT): Form | undefined {
  const recent = timed(solves).slice(0, count)
  if (recent.length < ENOUGH) return undefined
  const each = recent.map((solve) => {
    const offsets = solve.moveOffsetsMs!
    const totalMs = solve.endedAt - solve.startedAt
    const pauseMs = offsets.reduce((sum, at, index) => (index && at - offsets[index - 1] >= STOP_MS ? sum + at - offsets[index - 1] : sum), 0)
    const turns = countTurns(solve.moves)
    return { totalMs, pauseMs, turns, pace: turns / Math.max(1, (totalMs - pauseMs) / 1000) }
  })
  return {
    solves: recent.length,
    seconds: mean(each.map((entry) => entry.totalMs)) / 1000,
    pauseMs: mean(each.map((entry) => entry.pauseMs)),
    turns: mean(each.map((entry) => entry.turns)),
    pace: mean(each.map((entry) => entry.pace))
  }
}

export type PaceBook = { best?: { caseId: string; turnMs: number }; usual: Map<string, number> }

/** Milliseconds per turn inside each last layer algorithm, the pauses in the middle included. */
export function readPace(solves: SolveRecord[], stages: StageRecord[]): PaceBook {
  const recent = new Map(timed(solves).slice(0, PACE_SAMPLE).map((solve) => [solve.id, solve]))
  const samples = new Map<string, number[]>()
  for (const stage of stages) {
    const solve = recent.get(stage.solveId)
    if (!solve || !stage.caseId || stage.caseId.endsWith('-skip') || (stage.name !== 'OLL' && stage.name !== 'PLL')) continue
    const turns = countTurns(solve.moves.slice(stage.startEvent, stage.endEvent + 1))
    if (turns < 5) continue
    const offsets = solve.moveOffsetsMs!
    const list = samples.get(stage.caseId)
    const turnMs = (offsets[stage.endEvent] - offsets[stage.startEvent]) / (turns - 1)
    if (list) list.push(turnMs)
    else samples.set(stage.caseId, [turnMs])
  }
  const usual = new Map([...samples].filter(([, list]) => list.length >= CASE_ENOUGH).map(([caseId, list]) => [caseId, median(list)]))
  const known = [...usual].filter(([caseId]) => caseId.startsWith('pll-') && samples.get(caseId)!.length >= CASE_ENOUGH * 3).sort((left, right) => left[1] - right[1])[0]
  return { usual, best: known && { caseId: known[0], turnMs: known[1] } }
}

const STEP = 0.85
const NEAR_BEST = 1.15
const FIRST_TARGET_MS = 190

/** One step quicker than the solver's own usual, never asking for more than their best algorithm. */
export function paceTarget(book: PaceBook, caseId: string, lately: number[] = []) {
  const usual = lately.length >= 3 ? median(lately) : book.usual.get(caseId)
  if (usual === undefined) return FIRST_TARGET_MS
  return Math.max(usual * STEP, (book.best?.turnMs ?? 0) * NEAR_BEST)
}

export const isSlow = (book: PaceBook, caseId: string) => {
  const usual = book.usual.get(caseId)
  return usual !== undefined && book.best !== undefined && usual > book.best.turnMs * 1.3
}
