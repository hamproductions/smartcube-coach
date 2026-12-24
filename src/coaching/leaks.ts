import type { SolveRecord, StageRecord } from '../domain/models'
import { readSolve } from './reading'

export type LeakKind = 'stops' | 'see' | 'slow'
export type Leak = { caseId: string; set: 'OLL' | 'PLL' | 'F2L'; name: string; kind: LeakKind; seen: number; costMs: number; measured: boolean }

const RECENT = 1000
const MINIMUM = 5

const median = (values: number[]) => {
  const sorted = [...values].sort((left, right) => left - right)
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0
}

const seededLeaks: Leak[] = [
  ...['aa', 'ab', 'gc', 'gd', 'nb', 'e', 'v'].map((id) => ({ caseId: `pll-${id}`, set: 'PLL' as const, kind: 'stops' as const })),
  ...['20', '09', '13'].map((id) => ({ caseId: `oll-${id}`, set: 'OLL' as const, kind: 'stops' as const })),
  ...['47', '12', '56', '42', '16', '11', '41', '03', '04', '52'].map((id) => ({ caseId: `oll-${id}`, set: 'OLL' as const, kind: 'see' as const })),
  ...['fr-36', 'fl-36', 'fr-35', 'fl-35', 'fr-24', 'fl-24', 'fr-8', 'fl-8'].map((id) => ({ caseId: `f2l-${id}`, set: 'F2L' as const, kind: 'stops' as const })),
  ...[1, 2, 3, 4, 5, 6].map((id) => ({ caseId: `f2l-stuck-edge-${id}`, set: 'F2L' as const, kind: 'stops' as const }))
].map((entry) => ({ ...entry, name: '', seen: 0, costMs: 0, measured: false }))

export function findLeaks(solves: SolveRecord[], stages: StageRecord[]): Leak[] {
  const recent = [...solves].filter((solve) => solve.penalty !== 'dnf' && solve.moveOffsetsMs?.length).sort((left, right) => right.endedAt - left.endedAt).slice(0, RECENT)
  const wanted = new Set(recent.map((solve) => solve.id))
  const bySolve = new Map<string, StageRecord[]>()
  for (const stage of stages) {
    if (!wanted.has(stage.solveId)) continue
    const list = bySolve.get(stage.solveId)
    if (list) list.push(stage)
    else bySolve.set(stage.solveId, [stage])
  }

  type Sample = { see: number; turn: number; moves: number; stopped: boolean }
  const samples = { OLL: new Map<string, Sample[]>(), PLL: new Map<string, Sample[]>() }
  const names = new Map<string, string>()
  for (const solve of recent) {
    const reading = readSolve(solve, bySolve.get(solve.id) ?? [])
    for (const [set, entry] of [['OLL', reading?.oll], ['PLL', reading?.pll]] as const) {
      const caseId = entry?.stage.caseId
      if (!entry || !caseId || caseId.endsWith('-skip')) continue
      names.set(caseId, entry.stage.caseName ?? caseId)
      const list = samples[set].get(caseId) ?? []
      list.push({ see: entry.stage.recognitionMs ?? entry.entryMs, turn: entry.stage.executionMs ?? 0, moves: entry.stage.moveCount, stopped: entry.stopsInside > 0 })
      samples[set].set(caseId, list)
    }
  }

  const leaks: Leak[] = []
  for (const set of ['OLL', 'PLL'] as const) {
    const all = [...samples[set].values()].flat()
    const usualSee = median(all.map((sample) => sample.see))
    const usualPace = median(all.map((sample) => sample.turn / sample.moves))
    for (const [caseId, list] of samples[set]) {
      if (list.length < MINIMUM) continue
      const see = median(list.map((sample) => sample.see))
      const slow = median(list.map((sample) => sample.turn - sample.moves * usualPace))
      const stopped = list.filter((sample) => sample.stopped).length / list.length
      const over = Math.max(0, see - usualSee) + Math.max(0, slow)
      if (over <= 0) continue
      const kind: LeakKind = stopped >= 0.4 ? 'stops' : see - usualSee > slow ? 'see' : 'slow'
      leaks.push({ caseId, set, name: names.get(caseId) ?? caseId, kind, seen: list.length, costMs: over * list.length, measured: true })
    }
  }
  return leaks.sort((left, right) => right.costMs - left.costMs)
}

export function leakQueue(solves: SolveRecord[], stages: StageRecord[]): Leak[] {
  const measured = findLeaks(solves, stages)
  const sets = new Set(measured.map((leak) => leak.set))
  return [...measured, ...seededLeaks.filter((leak) => !sets.has(leak.set))]
}

export const leakReason: Record<LeakKind, (object: 'it' | 'them') => string> = {
  stops: (object) => `you stop in the middle of ${object}`,
  see: (object) => `you take too long to see ${object}`,
  slow: (object) => `your hands are slow on ${object}`
}
