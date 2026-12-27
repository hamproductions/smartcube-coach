import type { SolveRecord, StageRecord } from '../domain/models'
import type { CoachData } from './compose'
import { solveTrace, type Trace } from './feedback'
import { readSolve } from './reading'
import type { SkillId } from './skills'

export type Demo = { solve: SolveRecord; from: number; to: number; stopAfter: number; trace: Trace; caption: string }

const LOOK_BACK = 60
const LEAD_IN = 3
const LONGEST_MS = 7000

const PAIRS = ['first', 'second', 'third', 'fourth']

/** The solver's own latest solve that shows today's habit going wrong, cut to the moment it happens. */
export function pickDemo({ solves, stages }: Pick<CoachData, 'solves' | 'stages'>, skill: SkillId): Demo | undefined {
  const recent = [...solves].filter((solve) => solve.penalty !== 'dnf' && solve.moveOffsetsMs?.length).sort((left, right) => right.endedAt - left.endedAt).slice(0, LOOK_BACK)
  const wanted = new Set(recent.map((solve) => solve.id))
  const grouped = new Map<string, StageRecord[]>()
  for (const stage of stages) if (wanted.has(stage.solveId)) grouped.set(stage.solveId, [...(grouped.get(stage.solveId) ?? []), stage])
  for (const solve of recent) {
    const own = grouped.get(solve.id) ?? []
    const demo = skill === 'cross' ? crossDemo(solve, own) : flowDemo(solve, own)
    if (demo) return demo
  }
  return undefined
}

const cut = (whole: Trace, from: number, to: number): Trace => {
  const start = whole.at[from]
  return {
    at: whole.at.slice(from, to + 1).map((at) => at - start),
    joins: whole.joins.filter((join) => join.index > from && join.index <= to).map((join) => ({ ...join, index: join.index - from }))
  }
}

function flowDemo(solve: SolveRecord, stages: StageRecord[]): Demo | undefined {
  const reading = readSolve(solve, stages)
  const whole = solveTrace(solve, stages)
  const pair = reading?.pairStops[0]
  const at = whole?.joins.findIndex((entry) => entry.pair === pair) ?? -1
  const next = pair === undefined ? undefined : whole?.joins[at]
  const join = whole?.joins[at - 1]
  if (!whole || !join || !next || pair === undefined) return undefined
  const from = Math.max(0, join.index - LEAD_IN - 1)
  const to = Math.min(next.index - 1, whole.at.length - 1)
  if (join.index >= to || whole.at[to] - whole.at[from] > LONGEST_MS) return undefined
  return { solve, from, to, stopAfter: join.index - from, trace: cut(whole, from, to), caption: `You stop here, before the ${PAIRS[pair - 1]} pair.` }
}

function crossDemo(solve: SolveRecord, stages: StageRecord[]): Demo | undefined {
  const reading = readSolve(solve, stages)
  const whole = solveTrace(solve, stages)
  const cross = whole?.joins[0]
  if (!whole || !cross || !reading?.crossStops) return undefined
  const to = Math.min(cross.index - 1, whole.at.length - 1)
  if (to < 3 || whole.at[to] > LONGEST_MS) return undefined
  const gaps = whole.at.slice(1, to + 1).map((at, index) => at - whole.at[index])
  return { solve, from: 0, to, stopAfter: gaps.indexOf(Math.max(...gaps)) + 1, trace: cut(whole, 0, to), caption: 'You stop here, in the middle of the cross.' }
}
