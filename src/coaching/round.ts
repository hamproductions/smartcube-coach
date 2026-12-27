import type { SolveRecord, StageRecord } from '../domain/models'
import { averageOf } from '../domain/statistics'
import { countTurns } from '../domain/turnCount'
import { caseLabel, sentence } from './caseNames'
import type { SpotTarget } from './compose'
import type { Verdict } from './feedback'
import { STOP_MS, readSolve } from './reading'

/** Where time goes in a solve: the plan of the cross, the way into the first pair, between the pairs, inside a pair, before the last layer, inside its algorithm, too many turns. */
export type LossKind = 'cross' | 'first' | 'pairs' | 'inside' | 'look' | 'case' | 'long'
export const LOSS_KINDS: LossKind[] = ['cross', 'first', 'pairs', 'inside', 'look', 'case', 'long']

type Costs = Record<LossKind, number>
export type SolveCosts = { solveId: string; costs: Costs; worstPair?: number; lookAt?: 'OLL' | 'PLL'; brokenCase?: { id: string; name?: string } }

export type Loss = { kind: LossKind; ms: number; shown: number; pair?: number; caseId?: string; caseName?: string; lookAt?: 'OLL' | 'PLL' }

export const ROUND = 5
const SITTING_GAP_MS = 45 * 60_000
const BASELINE = 1000
const BASELINE_ENOUGH = 25
const SHOWS_MS = 500
const TURN_MS = 250
/** What a good solve still needs, until the solver has enough solves of their own to say it better. */
const FIRST_GUESS: Costs = { cross: 0, first: 300, pairs: 900, inside: 400, look: 1300, case: 0, long: 32 * TURN_MS }

const order = (left: StageRecord, right: StageRecord) => left.startEvent - right.startEvent

export function solveCosts(solve: SolveRecord, stages: StageRecord[]): SolveCosts | undefined {
  const offsets = solve.moveOffsetsMs
  const reading = solve.penalty === 'dnf' ? undefined : readSolve(solve, stages)
  if (!offsets || !reading) return undefined
  const stops = (stage: StageRecord) => {
    let total = 0
    for (let at = stage.startEvent + 1; at <= stage.endEvent; at += 1) if (offsets[at] - offsets[at - 1] >= STOP_MS) total += offsets[at] - offsets[at - 1]
    return total
  }
  const pairs = stages.filter((stage) => stage.name.startsWith('F2L') && stage.moveCount > 0).sort(order)
  const cross = stages.find((stage) => stage.name === 'Cross')!
  const waits = reading.pairWaits
  const between = waits.slice(1)
  const looks = ([['OLL', reading.oll], ['PLL', reading.pll]] as const).flatMap(([name, entry]) => (entry && !entry.stage.caseId?.endsWith('-skip') ? [{ name, ms: entry.stage.recognitionMs ?? entry.entryMs }] : []))
  const broken = [reading.oll, reading.pll].flatMap((entry) => (entry?.stage.caseId && !entry.stage.caseId.endsWith('-skip') && entry.stopsInside ? [{ id: entry.stage.caseId, name: entry.stage.caseName, ms: stops(entry.stage) }] : [])).sort((left, right) => right.ms - left.ms)
  const longest = between.reduce((best, ms, index) => (ms > between[best] ? index : best), 0)
  return {
    solveId: solve.id,
    costs: {
      cross: stops(cross),
      first: waits[0] ?? 0,
      pairs: between.reduce((sum, ms) => sum + ms, 0),
      inside: pairs.reduce((sum, stage) => sum + stops(stage), 0) - (reading.alignedMs ?? 0),
      look: looks.reduce((sum, look) => sum + look.ms, 0),
      case: broken.reduce((sum, entry) => sum + entry.ms, 0),
      long: pairs.reduce((sum, stage) => sum + countTurns(solve.moves.slice(stage.startEvent, stage.endEvent + 1)), 0) * TURN_MS
    },
    worstPair: between.length ? longest + 2 : undefined,
    lookAt: looks.sort((left, right) => right.ms - left.ms)[0]?.name,
    brokenCase: broken[0]
  }
}

const quarter = (values: number[]) => [...values].sort((left, right) => left - right)[Math.floor(values.length / 4)] ?? 0

/** What the solver's own better solves need for each part. */
export function goodLevel(costs: SolveCosts[]): Costs {
  if (costs.length < BASELINE_ENOUGH) return FIRST_GUESS
  return Object.fromEntries(LOSS_KINDS.map((kind) => [kind, quarter(costs.map((entry) => entry.costs[kind]))])) as Costs
}

const over = (entry: SolveCosts, good: Costs, kind: LossKind) => Math.max(0, entry.costs[kind] - good[kind])
export const shows = (entry: SolveCosts, good: Costs, kind: LossKind) => over(entry, good, kind) >= SHOWS_MS

const mostOften = <Value,>(values: Value[]) => [...new Set(values)].map((value) => ({ value, count: values.filter((entry) => entry === value).length })).sort((left, right) => right.count - left.count)[0]?.value

/** Largest first. One bad solve is bad luck, so what showed in more than one of the five comes before what did not. */
export function losses(round: SolveCosts[], good: Costs): Loss[] {
  const all = LOSS_KINDS.map((kind): Loss => {
    const showing = round.filter((entry) => shows(entry, good, kind))
    const broken = showing.flatMap((entry) => (kind === 'case' && entry.brokenCase ? [entry.brokenCase] : []))
    const caseId = mostOften(broken.map((entry) => entry.id))
    return {
      kind, ms: round.reduce((sum, entry) => sum + over(entry, good, kind), 0), shown: showing.length,
      pair: kind === 'pairs' ? mostOften(showing.map((entry) => entry.worstPair)) : undefined,
      lookAt: kind === 'look' ? mostOften(showing.map((entry) => entry.lookAt)) : undefined,
      caseId, caseName: broken.find((entry) => entry.id === caseId)?.name
    }
  }).filter((loss) => loss.shown > 0)
  const often = (loss: Loss) => Number(loss.shown > 1 || round.length === 1)
  return all.sort((left, right) => often(right) - often(left) || right.ms - left.ms)
}

const PAIRS = ['', 'first', 'second', 'third', 'fourth']
const times = (shown: number, of: number) => (of === 1 ? '' : shown === of ? ` in all ${of}` : ` in ${shown} of ${of}`)

export function sayLoss(loss: Loss, of: number): { headline: string; cue: string } {
  const often = times(loss.shown, of)
  switch (loss.kind) {
    case 'cross': return { headline: `Your cross ran out of plan${often}.`, cue: 'Keep looking until you can say every turn. Looking is not timed here.' }
    case 'first': return { headline: `You stopped after the cross${often}.`, cue: 'Find the first pair before you start, and keep it in mind through the cross.' }
    case 'pairs': return { headline: `The ${PAIRS[loss.pair ?? 2]} pair kept you waiting${often}.`, cue: `Turn the ${PAIRS[(loss.pair ?? 2) - 1]} pair slower and look for the ${PAIRS[loss.pair ?? 2]} one meanwhile.` }
    case 'inside': return { headline: `You stopped in the middle of a pair${often}.`, cue: 'Choose one way in and finish it, even when you see a shorter one halfway.' }
    case 'look': return { headline: `You waited before the ${loss.lookAt ?? 'last layer'}${often}.`, cue: loss.lookAt === 'PLL' ? 'Watch the side stickers while the OLL finishes.' : 'Look at the top while the last pair goes in.' }
    case 'case': return { headline: `${sentence(caseLabel(loss.caseId ?? '', loss.caseName))} broke in the middle.`, cue: 'Your hands do not have it yet. Slower, in one piece.' }
    case 'long': return { headline: `Your pairs went the long way${often}.`, cue: 'Bring corner and edge together on top before you go for the slot.' }
  }
}

export const drillFor = (loss: Loss): SpotTarget => {
  if (loss.kind === 'cross') return { skill: 'cross' }
  if (loss.kind === 'first') return { skill: 'flow', from: 'coach:flow-1' }
  if (loss.kind === 'case' && loss.caseId) return { caseId: loss.caseId }
  if (loss.kind === 'look') return { look: true }
  if (loss.kind === 'inside') return { inside: true }
  if (loss.kind === 'long') return { lever: 'turns' }
  return { skill: 'flow', from: 'coach:flow-2' }
}

const GOOD_NEWS: Record<LossKind, string> = {
  cross: 'Cross in one go.', first: 'Straight into the first pair.', pairs: 'No long wait between pairs.', inside: 'No stop inside a pair.',
  look: 'You saw the last layer in time.', case: 'No algorithm broke.', long: 'Short pairs.'
}

/** One solve, judged on the one thing being worked on. What cost most elsewhere is only the second sentence. */
export function judgeSolve(entry: SolveCosts, good: Costs, focus: LossKind | undefined): Verdict {
  const all = losses([entry], good)
  const own = all.find((loss) => loss.kind === focus)
  if (own) return { clean: false, stops: 1, ...sayLoss(own, 1) }
  const other = all[0]
  if (!focus) return other ? { clean: false, stops: 1, ...sayLoss(other, 1) } : { clean: true, stops: 0, headline: 'Nothing held you up.', cue: 'Same again.' }
  return { clean: true, stops: 0, headline: GOOD_NEWS[focus], cue: other ? sayLoss(other, 1).headline : 'Nothing else held you up either. Same again.' }
}

/** A drill that was finished, and how often its reason had shown before: `shown` times in `of` solves. */
export type Focus = { kind: LossKind; shown: number; of: number; at: number }
export type Sitting = {
  /** The solves since the last full five, oldest first. */
  open: SolveRecord[]
  /** The last full five, oldest first. */
  round?: SolveRecord[]
  ao5?: number
}

export const isOwn = (solve: SolveRecord) => solve.source === 'cube' || solve.source === 'replay'

/** Solves made one after another, in fives. A drill in between starts a new five. */
export function readSitting(solves: SolveRecord[], now: number, since = 0): Sitting {
  const recent = solves.filter((solve) => isOwn(solve) && solve.endedAt > since).sort((left, right) => right.endedAt - left.endedAt)
  const mine: SolveRecord[] = []
  let after = now
  for (const solve of recent) {
    if (after - solve.endedAt > SITTING_GAP_MS) break
    mine.unshift(solve)
    after = solve.startedAt
  }
  const full = mine.length - (mine.length % ROUND)
  const round = full ? mine.slice(full - ROUND, full) : undefined
  return { open: mine.slice(full), round, ao5: round && averageOf([...round].reverse(), ROUND) }
}

export function baselineCosts(solves: SolveRecord[], stages: Map<string, StageRecord[]>, before = Infinity): SolveCosts[] {
  return solves.filter((solve) => solve.endedAt < before && solve.moveOffsetsMs?.length).sort((left, right) => right.endedAt - left.endedAt).slice(0, BASELINE)
    .flatMap((solve) => solveCosts(solve, stages.get(solve.id) ?? []) ?? [])
}

export function stagesBySolve(stages: StageRecord[]) {
  const grouped = new Map<string, StageRecord[]>()
  for (const stage of stages) {
    const list = grouped.get(stage.solveId)
    if (list) list.push(stage)
    else grouped.set(stage.solveId, [stage])
  }
  return grouped
}

/** Did the drill help? Told as how often it showed, before and after. */
export function sayChange(before: Focus, round: SolveCosts[], good: Costs): { good: boolean; text: string } {
  const now = round.filter((entry) => shows(entry, good, before.kind)).length
  const what: Record<LossKind, string> = {
    cross: 'Your cross ran out of plan', first: 'You stopped after the cross', pairs: 'You waited between pairs', inside: 'You stopped inside a pair',
    look: 'You waited before the last layer', case: 'An algorithm broke', long: 'Your pairs went the long way'
  }
  const text = `${what[before.kind]} in ${now} of ${round.length}. Before the drill: ${before.shown} of ${before.of}.`
  const [share, wasShare] = [now / round.length, before.shown / before.of]
  return share < wasShare ? { good: true, text: `It helped. ${text}` } : { good: false, text: share === wasShare ? `${text} Once more, slower.` : `${text} That happens. Once more, slower.` }
}
