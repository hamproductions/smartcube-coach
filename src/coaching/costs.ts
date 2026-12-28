import type { SolveRecord, StageRecord } from '../domain/models'
import { median } from './form'

export type CostSet = 'F2L' | 'OLL' | 'PLL'
/** What one case costs over the solver's own usual look, and over the algorithm the app shows for it at the solver's own pace. */
export type CaseCost = { caseId: string; set: CostSet; seen: number; lookMs: number; turnMs: number; perSolveMs: number }
/** One stage that cost more than it had to. */
export type DearStage = { caseId: string; set: CostSet; lookMs: number; turnMs: number; turns: number; needed?: number }

const RECENT = 200
/** A case seen once says little, so every case starts with this many ordinary sights. */
const ORDINARY = 3
const ENOUGH_SOLVES = 8
const WORTH_SAYING_MS = 700

const setOf = (stage: StageRecord): CostSet | undefined => stage.name.startsWith('F2L') ? 'F2L' : stage.name === 'OLL' || stage.name === 'PLL' ? stage.name : undefined
/** A pair without `turns` was read before the analysis knew which way up a white cross is, so its case is not to be trusted. */
const isCase = (stage: StageRecord) => Boolean(stage.caseId) && !/-(skip|free)$/.test(stage.caseId!) && stage.moveCount > 0 && (stage.turns !== undefined || !stage.name.startsWith('F2L'))
const turnsOf = (stage: StageRecord) => stage.turns ?? stage.moveCount
/** The four slots hold the same pair, seen from another corner. */
const kindOf = (caseId: string) => caseId.replace(/^f2l-(fr|fl|br|bl)-/, 'f2l-')

type Usual = Record<CostSet, { look: number; pace: number }>

function usualOf(stages: StageRecord[]): Usual {
  const read = (set: CostSet) => {
    const mine = stages.filter((stage) => setOf(stage) === set && isCase(stage))
    return { look: median(mine.map((stage) => stage.recognitionMs ?? 0)) ?? 0, pace: median(mine.map((stage) => (stage.executionMs ?? 0) / turnsOf(stage))) ?? 0 }
  }
  return { F2L: read('F2L'), OLL: read('OLL'), PLL: read('PLL') }
}

function costOf(stage: StageRecord, usual: Usual) {
  const set = setOf(stage)!
  const needed = set === 'F2L' ? stage.neededTurns : undefined
  return { look: (stage.recognitionMs ?? 0) - usual[set].look, turn: (stage.executionMs ?? 0) - (needed ?? turnsOf(stage)) * usual[set].pace }
}

/** The stages of the last solves that carry a case, newest solves only. */
function recentStages(solves: SolveRecord[], stages: StageRecord[]) {
  const recent = [...solves].filter((solve) => solve.penalty !== 'dnf' && solve.moves.length > 0).sort((left, right) => right.endedAt - left.endedAt).slice(0, RECENT)
  const wanted = new Set(recent.map((solve) => solve.id))
  const mine = stages.filter((stage) => wanted.has(stage.solveId) && setOf(stage) && isCase(stage))
  /** Each set is judged by the solves that say something about it: imported ones know no pairs. */
  const count = (set: CostSet) => new Set(mine.filter((stage) => setOf(stage) === set).map((stage) => stage.solveId)).size
  return { mine, counts: { F2L: count('F2L'), OLL: count('OLL'), PLL: count('PLL') } satisfies Record<CostSet, number> }
}

/**
 * Dearest first. Tried on 508 recorded solves of one solver: the eight cases it names from any 32 solves cost 0.85 s of each
 * of the 120 solves that followed, where eight cases at random cost 0.24 s and the best possible eight 1.27 s.
 */
export function caseCosts(solves: SolveRecord[], stages: StageRecord[]): CaseCost[] {
  const { mine: all, counts } = recentStages(solves, stages)
  const mine = all.filter((stage) => counts[setOf(stage)!] >= ENOUGH_SOLVES)
  const usual = usualOf(mine)
  const groups = new Map<string, StageRecord[]>()
  for (const stage of mine) groups.set(kindOf(stage.caseId!), [...(groups.get(kindOf(stage.caseId!)) ?? []), stage])
  return [...groups.values()].flatMap((group): CaseCost[] => {
    const costs = group.map((stage) => ({ id: stage.caseId!, ...costOf(stage, usual) }))
    const share = (pick: (cost: typeof costs[number]) => number) => costs.reduce((sum, cost) => sum + pick(cost), 0) / (costs.length + ORDINARY)
    const lookMs = share((cost) => cost.look)
    const turnMs = share((cost) => cost.turn)
    const over = Math.max(0, lookMs) + Math.max(0, turnMs)
    if (over <= 0) return []
    const bySlot = new Map<string, number>()
    for (const cost of costs) bySlot.set(cost.id, (bySlot.get(cost.id) ?? 0) + cost.look + cost.turn)
    const [caseId] = [...bySlot].sort((left, right) => right[1] - left[1])[0]
    return [{ caseId, set: setOf(group[0])!, seen: group.length, lookMs, turnMs, perSolveMs: over * group.length / counts[setOf(group[0])!] }]
  }).sort((left, right) => right.perSolveMs - left.perSolveMs)
}

/** What cost most in one solve, when it is a case that can be practised and worth a word. */
export function dearestIn(solve: SolveRecord, solves: SolveRecord[], stages: StageRecord[]): DearStage | undefined {
  const { mine: all, counts } = recentStages(solves, stages)
  const mine = all.filter((stage) => counts[setOf(stage)!] >= ENOUGH_SOLVES)
  const usual = usualOf(mine)
  const [worst] = mine.filter((stage) => stage.solveId === solve.id).map((stage) => ({ stage, ...costOf(stage, usual) })).sort((left, right) => (right.look + right.turn) - (left.look + left.turn))
  if (!worst || worst.look + worst.turn < WORTH_SAYING_MS) return undefined
  const { stage } = worst
  const set = setOf(stage)!
  return { caseId: stage.caseId!, set, lookMs: worst.look, turnMs: worst.turn, turns: turnsOf(stage), needed: set === 'F2L' ? stage.neededTurns : undefined }
}

export function sayDearest({ lookMs, turnMs, turns, needed }: DearStage) {
  if (lookMs > turnMs) return `You looked ${(lookMs / 1000).toFixed(1)} s longer than usual`
  return needed !== undefined && turns - needed >= 3 ? `${turns} turns, ${needed} do it` : `${(turnMs / 1000).toFixed(1)} s longer than usual`
}
