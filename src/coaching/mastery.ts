import type { SolveRecord, StageRecord, TrainerAttempt } from '../domain/models'
import { readSolve } from './reading'

export const CLOSED_LEVEL = 3
const DAY = 24 * 60 * 60 * 1000
const WAIT_DAYS = [0, 1, 3, 7, 14, 30]
export const CLEAN_IN_A_ROW = 3

export type CaseProgress = { caseId: string; level: number; dueAt: number; lastAt?: number; reps: number; bestRun: number; brokeLast: boolean }

export const dayOf = (at: number) => {
  const date = new Date(at)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

export const isClean = (attempt: TrainerAttempt) => attempt.clean ?? (attempt.outcome === 'success' && attempt.targetSatisfied !== false)

/** Falling short of a speed or a short answer is not breaking: only a stop in the middle is. */
export const didBreak = (attempt: TrainerAttempt) => (attempt.stops === undefined ? !isClean(attempt) : attempt.stops > 0)

const longestRun = (values: boolean[]) => {
  let best = 0
  let run = 0
  for (const value of values) {
    run = value ? run + 1 : 0
    best = Math.max(best, run)
  }
  return best
}

export function caseProgress(attempts: TrainerAttempt[]): Map<string, CaseProgress> {
  const byCase = new Map<string, TrainerAttempt[]>()
  for (const attempt of attempts) {
    // The drills for pairs and crosses say `clean` too, and are about no case.
    if (attempt.clean === undefined || attempt.family === 'inspection' || attempt.caseId.startsWith('coach:')) continue
    byCase.set(attempt.caseId, [...(byCase.get(attempt.caseId) ?? []), attempt])
  }
  const progress = new Map<string, CaseProgress>()
  for (const [caseId, list] of byCase) {
    const days = new Map<number, TrainerAttempt[]>()
    for (const attempt of [...list].sort((left, right) => (left.recordedAt ?? 0) - (right.recordedAt ?? 0))) {
      const day = dayOf(attempt.recordedAt ?? 0)
      days.set(day, [...(days.get(day) ?? []), attempt])
    }
    let level = 0
    let dueAt = 0
    let bestRun = 0
    for (const [day, reps] of days) {
      const run = longestRun(reps.map(isClean))
      bestRun = Math.max(bestRun, run)
      if (day < dueAt) continue
      if (run >= CLEAN_IN_A_ROW) {
        level = Math.min(WAIT_DAYS.length - 1, level + 1)
        dueAt = day + WAIT_DAYS[level] * DAY
      } else {
        if (reps.filter(didBreak).length * 2 > reps.length) level = Math.max(0, level - 1)
        dueAt = day + DAY
      }
    }
    const lastDay = [...days.values()].at(-1) ?? []
    const last = lastDay.at(-1)
    progress.set(caseId, { caseId, level, dueAt, lastAt: last?.recordedAt, reps: list.length, bestRun, brokeLast: lastDay.some(didBreak) })
  }
  return progress
}

/** Cases that went through a real solve without a stop since they were last drilled. */
export function provenInSolves(progress: Map<string, CaseProgress>, solves: SolveRecord[], stages: StageRecord[]) {
  const proven = new Set<string>()
  const watched = [...progress.values()].filter((entry) => entry.lastAt !== undefined)
  if (!watched.length) return proven
  const since = Math.min(...watched.map((entry) => entry.lastAt!))
  const recent = new Map(solves.filter((solve) => solve.endedAt > since).map((solve) => [solve.id, solve]))
  const grouped = new Map<string, StageRecord[]>()
  for (const stage of stages) if (recent.has(stage.solveId)) grouped.set(stage.solveId, [...(grouped.get(stage.solveId) ?? []), stage])
  for (const [solveId, list] of grouped) {
    const solve = recent.get(solveId)!
    const reading = readSolve(solve, list)
    for (const entry of [reading?.oll, reading?.pll]) {
      const known = entry?.stage.caseId ? progress.get(entry.stage.caseId) : undefined
      if (known && entry!.stopsInside === 0 && solve.endedAt > known.lastAt!) proven.add(known.caseId)
    }
  }
  return proven
}
