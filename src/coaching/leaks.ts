import type { SolveRecord, StageRecord } from '../domain/models'
import { caseCosts } from './costs'
import { median } from './form'
import { readSolve } from './reading'

export type LeakKind = 'stops' | 'see' | 'slow' | 'long'
export type Leak = { caseId: string; set: 'OLL' | 'PLL' | 'F2L'; name: string; kind: LeakKind; seen: number; costMs: number; seeCostMs: number; measured: boolean }

const RECENT = 1000
const MINIMUM = 5

const seededLeaks: Leak[] = [
  ...['aa', 'ab', 'gc', 'gd', 'nb', 'e', 'v'].map((id) => ({ caseId: `pll-${id}`, set: 'PLL' as const, kind: 'stops' as const })),
  ...['20', '09', '13'].map((id) => ({ caseId: `oll-${id}`, set: 'OLL' as const, kind: 'stops' as const })),
  ...['47', '12', '56', '42', '16', '11', '41', '03', '04', '52'].map((id) => ({ caseId: `oll-${id}`, set: 'OLL' as const, kind: 'see' as const })),
  ...['fr-36', 'fl-36', 'fr-35', 'fl-35', 'fr-24', 'fl-24'].map((id) => ({ caseId: `f2l-${id}`, set: 'F2L' as const, kind: 'long' as const })),
  ...[1, 2, 3, 4, 5, 6].map((id) => ({ caseId: `f2l-stuck-edge-${id}`, set: 'F2L' as const, kind: 'stops' as const }))
].map((entry) => ({ ...entry, name: '', seen: 0, costMs: 0, seeCostMs: 0, measured: false }))

const SLOW_TO_SEE = ['pll-e', 'oll-47', 'pll-aa', 'oll-12', 'pll-ab', 'oll-56', 'pll-gc', 'oll-42', 'pll-gd', 'oll-16', 'pll-rb', 'oll-11', 'oll-41', 'oll-03', 'oll-04', 'oll-52', 'oll-13']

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
      leaks.push({ caseId, set, name: names.get(caseId) ?? caseId, kind, seen: list.length, costMs: over * list.length, seeCostMs: Math.max(0, see - usualSee) * list.length, measured: true })
    }
  }
  const pairs = caseCosts(solves, stages).filter((cost) => cost.set === 'F2L').map((cost): Leak => {
    const look = Math.max(0, cost.lookMs)
    const turn = Math.max(0, cost.turnMs)
    return { caseId: cost.caseId, set: 'F2L', name: '', kind: turn >= look ? 'long' : 'see', seen: cost.seen, costMs: (look + turn) * cost.seen, seeCostMs: 0, measured: true }
  })
  return [...leaks, ...pairs].sort((left, right) => right.costMs - left.costMs)
}

export function leakQueue(solves: SolveRecord[], stages: StageRecord[]): Leak[] {
  const measured = findLeaks(solves, stages)
  const sets = new Set(measured.map((leak) => leak.set))
  return [...measured, ...seededLeaks.filter((leak) => !sets.has(leak.set))]
}

/** Cases that take longest to spot, worst first. */
export function slowToSee(leaks: Leak[]): string[] {
  const measured = leaks.filter((leak) => leak.seeCostMs > 0).sort((left, right) => right.seeCostMs - left.seeCostMs).map((leak) => leak.caseId)
  return [...new Set([...measured, ...SLOW_TO_SEE])]
}

export const leakReason: Record<LeakKind, (object: 'it' | 'them') => string> = {
  stops: (object) => `you stop in the middle of ${object}`,
  see: (object) => `you take too long to see ${object}`,
  slow: (object) => `your hands are slow on ${object}`,
  long: (object) => `you take the long way with ${object}`
}
