import { useEffect, useMemo, useState } from 'react'
import type { SolveRecord, StageRecord, TrainerAttempt } from '../domain/models'
import { bestAverageOf } from '../domain/statistics'
import { repositories } from '../storage/database'
import { solveTrace, type Trace, type Verdict } from './feedback'
import { lastDrill, subscribeDrill } from './run/savedRun'
import { ROUND, baselineCosts, goodLevel, isOwn, judgeSolve, losses, readSitting, sayChange, sayLoss, shows, solveCosts, stagesBySolve, type Focus, type Loss, type SolveCosts, ruleOf, tookStuck } from './round'
import { readOtherExercise, useOtherVerdicts } from './otherExercise'
import { readWeeks, type OtherExercise, type Weeks } from './weeks'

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
  /** Said once, on the fifth solve after a drill. */
  change?: { good: boolean; text: string }
  /** What the drills for the last thing drilled did over the weeks, and whether this one needs another exercise. */
  weeks?: Weeks[]
} & (
  | { step: 'before' }
  | { step: 'solve'; clean: boolean; trace?: Trace }
  | { step: 'round'; ao5?: number; best: boolean }
)

export function readRound(solves: SolveRecord[], stages: StageRecord[], drill: Focus | undefined, now: number): RoundView | undefined {
  const grouped = stagesBySolve(stages)
  const read = (solve: SolveRecord) => solveCosts(solve, grouped.get(solve.id) ?? [])
  const known = (list: SolveRecord[]) => list.flatMap((solve): SolveCosts | SolveCosts[] => read(solve) ?? [])
  const sitting = readSitting(solves, now, drill?.at)
  const since = drill ? solves.filter((solve) => isOwn(solve) && solve.endedAt > drill.at) : []
  const waiting = drill && since.length < ROUND ? drill : undefined
  const mine = [...(sitting.round ?? []), ...sitting.open]
  const good = goodLevel(baselineCosts(solves, grouped, mine[0]?.endedAt))
  const round = sitting.round && known(sitting.round)
  const after = drill && since.length === ROUND ? known(since) : []
  const change = drill && after.length ? sayChange(drill, after, good) : undefined
  const roundTop = round?.length ? losses(round, good)[0] : undefined

  if (!sitting.open.length && sitting.round && round?.length) {
    const said = roundTop ? sayLoss(roundTop, round.length) : { headline: 'Nothing held you up in these five.', cue: 'Same again.' }
    const month = solves.filter((solve) => solve.endedAt > now - MONTH_MS && !sitting.round!.includes(solve))
    const before = bestAverageOf(month, ROUND)
    return {
      step: 'round', ...said, loss: roundTop, rule: roundTop && ruleOf(roundTop),
      marks: round.map((entry) => !roundTop || !shows(entry, good, roundTop.kind)),
      ao5: sitting.ao5, best: sitting.ao5 !== undefined && before !== undefined && sitting.ao5 < before,
      change
    }
  }

  const lately = [...solves].filter((solve) => solve.moveOffsetsMs?.length).sort((left, right) => right.endedAt - left.endedAt).filter((solve) => !sitting.open.includes(solve)).slice(0, LATELY)
  const carried = waiting ? waiting.kind : (roundTop ?? losses(known(lately), good)[0])?.kind
  const last = sitting.open.at(-1)
  const lastCosts = last && read(last)
  if (last && lastCosts) {
    const verdict: Verdict = judgeSolve(lastCosts, good, carried)
    const open = known(sitting.open)
    const inOpen = losses(open, good)
    const inLast = losses([lastCosts], good)
    // The button trains what the words above it are about.
    const about = verdict.clean ? undefined : inLast.find(({ kind }) => kind === carried) ?? inLast[0]
    const rule = [...inOpen, ...losses(known(lately), good)].find((loss) => loss.kind === carried)
    return {
      rule: rule && ruleOf(rule), change,
      step: 'solve', clean: verdict.clean, headline: verdict.headline, cue: verdict.cue,
      trace: solveTrace(last, grouped.get(last.id) ?? []),
      marks: open.map((entry) => (carried ? !shows(entry, good, carried) : !losses([entry], good).length)),
      loss: about ? { ...inOpen.find(({ kind }) => kind === about.kind)!, ...about, shown: open.filter((entry) => shows(entry, good, about.kind)).length, stuckFirst: about.stuckFirst && open.filter(tookStuck).length } : inOpen.find((loss) => loss.kind === carried) ?? inOpen[0]
    }
  }
  if (last) return undefined
  const lateCosts = known(lately)
  const loss = losses(lateCosts, good).find((entry) => entry.kind === carried)
  return loss && lateCosts.length >= ROUND ? { step: 'before', marks: [], loss, rule: ruleOf(loss), ...sayLoss(loss, lateCosts.length) } : undefined
}

export function useRound(solves: SolveRecord[], stages: StageRecord[]) {
  const [drill, setDrill] = useState<Focus>()
  const [attempts, setAttempts] = useState<TrainerAttempt[]>([])
  const [others, setOthers] = useState<OtherExercise>()
  useEffect(() => {
    void repositories.attempts.all().then(setAttempts).catch(() => undefined)
    void readOtherExercise().then(setOthers).catch(() => setOthers({}))
  }, [])
  useEffect(() => {
    const read = () => void lastDrill().then(setDrill).catch(() => undefined)
    read()
    return subscribeDrill(read)
  }, [])
  const weeks = useMemo(() => (others ? readWeeks(solves, stages, attempts, others) : []), [solves, stages, attempts, others])
  useOtherVerdicts(weeks)
  return useMemo(() => {
    const view = solves.length ? readRound(solves, stages, drill, Date.now()) : undefined
    return view && { ...view, weeks }
  }, [solves, stages, drill, weeks])
}
