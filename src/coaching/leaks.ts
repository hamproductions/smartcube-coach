import type { SolveRecord, StageRecord } from '../domain/models'
import { caseCosts } from './costs'
import { median } from './form'
import { readSolve } from './reading'

export type LeakKind = 'stops' | 'see' | 'slow' | 'long'
export type Leak = { caseId: string; set: 'OLL' | 'PLL' | 'F2L'; name: string; kind: LeakKind; seen: number; costMs: number; seeCostMs: number; measured: boolean; /** Mostly done with two algorithms: the one for it is still to be learned. */ isTwoSteps?: boolean }

const RECENT = 1000
const MINIMUM = 5

/** For a solver nothing is known about yet: the cases that come up most and are learned first. A rare one is no start. */
const seededLeaks: Leak[] = [
  ...['t', 'jb', 'ua', 'ub', 'ja', 'y', 'ra'].map((id) => ({ caseId: `pll-${id}`, set: 'PLL' as const, kind: 'stops' as const })),
  ...['45', '33', '44', '37', '27', '26', '43', '31'].map((id) => ({ caseId: `oll-${id}`, set: 'OLL' as const, kind: 'stops' as const })),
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

  type Sample = { see: number; turn: number; moves: number; stopped: boolean; isTwoSteps: boolean }
  const samples = { OLL: new Map<string, Sample[]>(), PLL: new Map<string, Sample[]>() }
  const names = new Map<string, string>()
  for (const solve of recent) {
    const reading = readSolve(solve, bySolve.get(solve.id) ?? [])
    for (const [set, entry] of [['OLL', reading?.oll], ['PLL', reading?.pll]] as const) {
      const caseId = entry?.stage.caseId
      if (!entry || !caseId || caseId.endsWith('-skip')) continue
      names.set(caseId, entry.stage.caseName ?? caseId)
      const list = samples[set].get(caseId) ?? []
      list.push({ see: entry.stage.recognitionMs ?? entry.entryMs, turn: entry.stage.executionMs ?? 0, moves: entry.stage.moveCount, stopped: entry.stopsInside > 0, isTwoSteps: entry.stage.isTwoSteps ?? false })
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
      leaks.push({ caseId, set, name: names.get(caseId) ?? caseId, kind, seen: list.length, costMs: over * list.length, seeCostMs: Math.max(0, see - usualSee) * list.length, measured: true, ...(list.filter((sample) => sample.isTwoSteps).length * 2 > list.length ? { isTwoSteps: true } : {}) })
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

/** A case that was begun and still breaks comes again, also when neither the solves nor the list for a new solver name it. */
export function begunLeaks(leaks: Leak[], caseIds: string[]): Leak[] {
  const measured = new Set(leaks.filter((leak) => leak.measured).map((leak) => leak.set))
  return caseIds.filter((caseId) => !leaks.some((leak) => leak.caseId === caseId)).flatMap((caseId): Leak[] => {
    const set = (['PLL', 'OLL', 'F2L'] as const).find((name) => caseId.startsWith(`${name.toLowerCase()}-`))
    return set && !measured.has(set) ? [{ caseId, set, name: '', kind: 'stops', seen: 0, costMs: 0, seeCostMs: 0, measured: false }] : []
  })
}

/** Cases that take longest to spot, worst first. */
export function slowToSee(leaks: Leak[]): string[] {
  const measured = leaks.filter((leak) => leak.seeCostMs > 0).sort((left, right) => right.seeCostMs - left.seeCostMs).map((leak) => leak.caseId)
  return [...new Set([...measured, ...SLOW_TO_SEE])]
}

const leakReason: Record<LeakKind, (object: 'it' | 'them') => string> = {
  stops: (object) => `you stop in the middle of ${object}`,
  see: (object) => `you take too long to see ${object}`,
  slow: (object) => `your hands are slow on ${object}`,
  long: (object) => `you take the long way with ${object}`
}

/** What to say about a case that costs time. */
export const reasonOf = ({ kind, isTwoSteps }: Pick<Leak, 'kind' | 'isTwoSteps'>, object: 'it' | 'them') => (isTwoSteps ? `you do ${object} with two algorithms, and one is enough` : leakReason[kind](object))
