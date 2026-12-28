import type { AlgorithmRecord, TrainerAttempt } from '../../../domain/models'
import { averageOfTimes, oldestFirst } from '../../../domain/statistics'

export type RemoteResult = { id: string; record: AlgorithmRecord; success: boolean; lookMs?: number; turnMs: number; at?: number; isBest?: boolean; isCovered?: boolean }

/** All cases of a choice once, against one clock. */
export type CaseRun = { id: string; at: number; cases: number; solved: number; totalMs: number }

const RUN = 'case-run'
const COVERED = 'case-covered'

export const asCovered = (attempt: TrainerAttempt): TrainerAttempt => ({ ...attempt, setup: { ...attempt.setup, generatorId: COVERED } })

function groupBy<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>()
  for (const item of items) groups.set(key(item), [...groups.get(key(item)) ?? [], item])
  return groups
}

/** The last case of a run also carries what the clock showed and how many were solved, so the run outlives any of its cases. */
export const asPartOfRun = (attempt: TrainerAttempt, runId: string, cases: number, finish?: { totalMs: number; solved: number }): TrainerAttempt => ({
  ...attempt, family: 'time-attack', setup: { ...attempt.setup, seed: runId, generatorId: RUN, constraintHash: [cases, ...(finish ? [Math.round(finish.totalMs), finish.solved] : [])].join(':') }
})

const finishOf = (attempt: TrainerAttempt) => {
  const [, totalMs, solved] = attempt.setup.constraintHash.split(':').map(Number)
  return totalMs === undefined ? undefined : { totalMs, solved }
}

/** When the case that carries a run is deleted, another one of the run has to carry it. */
export function heirOf(attempts: TrainerAttempt[], id: string): TrainerAttempt | undefined {
  const leaving = attempts.find((attempt) => attempt.id === id)
  if (leaving?.setup.generatorId !== RUN) return undefined
  const group = attempts.filter((attempt) => attempt.setup.generatorId === RUN && attempt.setup.seed === leaving.setup.seed)
  const run = finishedRun(leaving.setup.seed, group)
  const heir = group.find((attempt) => attempt.id !== id)
  if (!run || !heir || group.some((attempt) => attempt.id !== id && finishOf(attempt))) return undefined
  return asPartOfRun(heir, run.id, run.cases, run)
}

const turnedCases = (attempts: TrainerAttempt[]) => attempts.filter((attempt) => attempt.family === 'algorithm' || attempt.setup.generatorId === RUN)

export function savedResults(attempts: TrainerAttempt[], records: AlgorithmRecord[]): RemoteResult[] {
  const byId = new Map(records.map((record) => [record.id, record]))
  return oldestFirst(turnedCases(attempts)).flatMap((attempt) => {
    const record = byId.get(attempt.caseId)
    if (!record) return []
    return [{ id: attempt.id, record, success: attempt.outcome === 'success', lookMs: attempt.recognitionMs, turnMs: attempt.executionMs ?? attempt.totalMs, at: attempt.recordedAt, isCovered: attempt.setup.generatorId === COVERED }]
  })
}

/** What was just done is shown before it is stored. */
export function withFresh(saved: RemoteResult[], fresh: RemoteResult[], removed: Set<string>) {
  const known = new Set(saved.map((result) => result.id))
  const now = new Map(fresh.map((result) => [result.id, result]))
  return [...saved.map((result) => now.get(result.id) ?? result), ...fresh.filter((result) => !known.has(result.id))].filter((result) => !removed.has(result.id))
}

export const bestTurn = (results: RemoteResult[], caseId: string) => results.reduce<number | undefined>((best, result) => result.success && result.record.id === caseId && (best === undefined || result.turnMs < best) ? result.turnMs : best, undefined)

const AVERAGES = [1, 5, 12, 50] as const

/** Newest and best of each average, over the turning time of solved cases. What was missed is counted apart: in practice one miss should not blank an average. */
export function averages(results: RemoteResult[]) {
  const all = results.filter((result) => result.success).map((result) => result.turnMs)
  return AVERAGES.map((count) => {
    const windows = count === 1 ? all : all.map((_, index) => index + 1 < count ? undefined : averageOfTimes(all.slice(index + 1 - count, index + 1), count))
    const real = windows.filter((value): value is number => value !== undefined)
    return { count, now: windows.at(-1), best: real.length ? Math.min(...real) : undefined }
  })
}

const RECENT = 5

export type CaseSummary = { record: AlgorithmRecord; tries: number; solved: number; lookMs?: number; turnMs?: number }

const middle = (values: number[]) => values.length ? [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] : undefined

/** Slowest first, look and turning together, over the last five of each case. Cases that were only missed come first of all. */
export function byCase(results: RemoteResult[]): CaseSummary[] {
  const groups = groupBy(results, (result) => result.record.id)
  const slow = (entry: CaseSummary) => entry.turnMs === undefined ? Infinity : entry.turnMs + (entry.lookMs ?? 0)
  return [...groups.values()].map((group) => {
    const recent = group.filter((result) => result.success).slice(-RECENT)
    return { record: group[0].record, tries: group.length, solved: group.filter((result) => result.success).length, lookMs: middle(recent.flatMap((result) => result.lookMs ?? [])), turnMs: middle(recent.map((result) => result.turnMs)) }
  }).sort((a, b) => slow(b) - slow(a))
}

/** Finished runs, newest first. A run that was left has fewer attempts than cases. */
export function savedRuns(attempts: TrainerAttempt[], caseIds: Set<string>): CaseRun[] {
  const groups = groupBy(attempts.filter((attempt) => attempt.setup.generatorId === RUN && caseIds.has(attempt.caseId)), (attempt) => attempt.setup.seed)
  return [...groups].flatMap(([id, group]) => finishedRun(id, group) ?? []).filter((run) => run.solved > 0).sort((a, b) => b.at - a.at)
}

function finishedRun(id: string, group: TrainerAttempt[]): CaseRun | undefined {
  const cases = Number.parseInt(group[0].setup.constraintHash, 10)
  const at = Math.max(...group.map((attempt) => attempt.recordedAt ?? 0))
  const finish = group.map(finishOf).find(Boolean)
  if (finish) return { id, at, cases, ...finish }
  // Runs of version 1.0.7 carry no total of their own.
  if (group.length < cases) return undefined
  const begun = Math.min(...group.map((attempt) => attempt.startedAt + (attempt.recognitionMs ?? 0)))
  return { id, at, cases, solved: group.filter((attempt) => attempt.outcome === 'success').length, totalMs: Math.max(...group.map((attempt) => attempt.endedAt)) - begun }
}
