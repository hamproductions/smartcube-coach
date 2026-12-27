import { useEffect, useMemo, useState } from 'react'
import type { SolveRecord, StageRecord } from '../domain/models'
import { bestAverageOf } from '../domain/statistics'
import { repositories } from '../storage/database'
import { solveTrace, type Trace, type Verdict } from './feedback'
import { ROUND, baselineCosts, goodLevel, judgeSolve, losses, readSitting, sayChange, sayLoss, shows, solveCosts, stagesBySolve, type Focus, type Loss, type SolveCosts } from './round'

const DRILLED = 'coach.round.drill'
const LATELY = 15
const MONTH_MS = 30 * 86_400_000

export type RoundView = {
  /** One entry for each solve of these five, true when the thing being worked on did not show. */
  marks: boolean[]
  /** What the drill button drills. */
  loss?: Loss
  headline: string
  cue: string
  /** What to keep in mind in the next solve. */
  rule?: string
} & (
  | { step: 'before' }
  | { step: 'solve'; clean: boolean; trace?: Trace }
  | { step: 'round'; ao5?: number; best: boolean; change?: { good: boolean; text: string } }
)

export async function rememberDrill(loss: Loss) {
  await repositories.settings.put({ key: DRILLED, value: { kind: loss.kind, shown: loss.shown, at: Date.now() } satisfies Focus })
}

export function readRound(solves: SolveRecord[], stages: StageRecord[], drill: Focus | undefined, now: number): RoundView | undefined {
  const grouped = stagesBySolve(stages)
  const read = (solve: SolveRecord) => solveCosts(solve, grouped.get(solve.id) ?? [])
  const known = (list: SolveRecord[]) => list.flatMap((solve): SolveCosts | SolveCosts[] => read(solve) ?? [])
  const sitting = readSitting(solves, now, drill?.at)
  const mine = [...(sitting.round ?? []), ...sitting.open]
  const good = goodLevel(baselineCosts(solves, grouped, mine[0]?.endedAt))
  const round = sitting.round && known(sitting.round)
  const roundTop = round?.length ? losses(round, good)[0] : undefined

  if (!sitting.open.length && sitting.round && round?.length) {
    const said = roundTop ? sayLoss(roundTop, round.length) : { headline: 'Nothing held you up in these five.', cue: 'Same again.' }
    const month = solves.filter((solve) => solve.endedAt > now - MONTH_MS && !sitting.round!.includes(solve))
    const before = bestAverageOf(month, ROUND)
    return {
      step: 'round', ...said, loss: roundTop, rule: roundTop && said.cue,
      marks: round.map((entry) => !roundTop || !shows(entry, good, roundTop.kind)),
      ao5: sitting.ao5, best: sitting.ao5 !== undefined && before !== undefined && sitting.ao5 < before,
      change: drill && sitting.first ? sayChange(drill, round, good) : undefined
    }
  }

  const lately = [...solves].filter((solve) => solve.moveOffsetsMs?.length).sort((left, right) => right.endedAt - left.endedAt).filter((solve) => !sitting.open.includes(solve)).slice(0, LATELY)
  const carried = drill && !sitting.round ? drill.kind : (roundTop ?? losses(known(lately), good)[0])?.kind
  const last = sitting.open.at(-1)
  const lastCosts = last && read(last)
  if (last && lastCosts) {
    const verdict: Verdict = judgeSolve(lastCosts, good, carried)
    const open = known(sitting.open)
    const rule = [...losses(open, good), ...losses(known(lately), good)].find((loss) => loss.kind === carried)
    return {
      rule: rule && sayLoss(rule, 1).cue,
      step: 'solve', clean: verdict.clean, headline: verdict.headline, cue: verdict.cue,
      trace: solveTrace(last, grouped.get(last.id) ?? []),
      marks: open.map((entry) => (carried ? !shows(entry, good, carried) : !losses([entry], good).length)),
      loss: losses(open, good).find((loss) => loss.kind === carried) ?? losses(open, good)[0]
    }
  }
  if (last) return undefined
  const lateCosts = known(lately)
  const loss = losses(lateCosts, good).find((entry) => entry.kind === carried)
  return loss && lateCosts.length >= ROUND ? { step: 'before', marks: [], loss, rule: sayLoss(loss, 1).cue, ...sayLoss(loss, lateCosts.length) } : undefined
}

export function useRound(solves: SolveRecord[], stages: StageRecord[]) {
  const [drill, setDrill] = useState<Focus>()
  useEffect(() => { void repositories.settings.get(DRILLED).then((stored) => setDrill(stored?.value as Focus | undefined)).catch(() => undefined) }, [])
  return useMemo(() => (solves.length ? readRound(solves, stages, drill, Date.now()) : undefined), [solves, stages, drill])
}
