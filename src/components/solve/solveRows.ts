import { averageOf, bestAverageOf } from '../../domain/statistics'
import type { SolveRecord, StageRecord } from '../../domain/models'
import { countTurns } from '../../domain/turnCount'

export type SolveRow = { id: string; tps: string; time: string; best?: boolean; selected?: boolean; endedAt?: number }
export type StageSplit = { label: string; seconds: number }
export type AverageRow = { label: string; now: string; best: string; emphasis?: boolean }

/** A value the solves cannot support is a dash, never 0.00. */
const DASH = '–'
const LISTED = 60

export const secondsOf = (solve: SolveRecord) => ((solve.endedAt - solve.startedAt) + (solve.penalty === '+2' ? 2000 : 0)) / 1000
export const timeOf = (solve: SolveRecord) => solve.penalty === 'dnf' ? 'DNF' : secondsOf(solve).toFixed(2)

function tpsOf(solve: SolveRecord) {
  const elapsed = (solve.endedAt - solve.startedAt) / 1000
  return elapsed <= 0 || solve.moves.length === 0 ? DASH : (countTurns(solve.moves) / elapsed).toFixed(2)
}

const inSeconds = (milliseconds: number | undefined) => milliseconds === undefined ? DASH : (milliseconds / 1000).toFixed(2)

function bestOf(solves: SolveRecord[]) {
  const times = solves.filter((solve) => solve.penalty !== 'dnf').map(secondsOf)
  return times.length ? times.reduce((best, value) => Math.min(best, value)) : undefined
}

export function solveRows(solves: SolveRecord[], selectedId?: string): SolveRow[] {
  const best = bestOf(solves)
  return solves.slice(0, LISTED).map((solve) => ({
    id: solve.id,
    endedAt: solve.endedAt,
    tps: tpsOf(solve),
    time: timeOf(solve),
    best: solve.penalty !== 'dnf' && best !== undefined && Math.abs(secondsOf(solve) - best) < 0.0001,
    selected: solve.id === selectedId
  }))
}

export function averageRows(solves: SolveRecord[], selected?: SolveRecord): AverageRow[] {
  const best = bestOf(solves)
  return [
    { label: 'single', now: selected ? timeOf(selected) : DASH, best: best === undefined ? DASH : best.toFixed(2) },
    ...[5, 12, 50, 100].map((count) => ({ label: `ao${count}`, now: inSeconds(averageOf(solves, count)), best: inSeconds(bestAverageOf(solves, count)), emphasis: count === 5 }))
  ]
}

/** Cross, the four pairs together, OLL and PLL. */
export function splitsOf(stages: StageRecord[]): StageSplit[] {
  const bands: Array<[string, (stage: StageRecord) => boolean]> = [
    ['Cross', (stage) => stage.name === 'Cross'], ['F2L', (stage) => stage.name.startsWith('F2L')], ['OLL', (stage) => stage.name === 'OLL'], ['PLL', (stage) => stage.name === 'PLL' || stage.name === 'AUF']
  ]
  return bands.flatMap(([label, belongs]) => {
    const measured = stages.filter((stage) => belongs(stage) && (stage.executionMs !== undefined || stage.recognitionMs !== undefined))
    if (!measured.length) return []
    return [{ label, seconds: measured.reduce((total, stage) => total + (stage.recognitionMs ?? 0) + (stage.executionMs ?? 0), 0) / 1000 }]
  })
}
