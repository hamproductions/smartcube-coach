import type { SolveRecord, StageRecord } from '../domain/models'
import { caseLabel, sentence } from './caseNames'
import { crossAlignment, order, readSolve, stopsIn } from './reading'
import type { Rung, SkillId } from './skills'

export type Verdict = { clean: boolean; stops: number; headline: string; cue: string }

const PAIRS = ['first', 'second', 'third', 'fourth']
const SPARE_TURNS = 2
const turns = (count: number) => `${count} turn${count === 1 ? '' : 's'}`

export function gradeCross(rung: Rung, times: number[], shortest?: number): Verdict {
  const stops = stopsIn(times)
  const extra = shortest === undefined ? 0 : Math.max(0, times.length - shortest)
  const tooLong = rung.maxExtraTurns !== undefined && extra > rung.maxExtraTurns
  const clean = stops.length <= rung.maxStops && !tooLong
  if (stops.length) {
    return {
      clean, stops: stops.length,
      headline: clean ? 'One stop. That still counts here.' : stops.length === 1 ? `You stopped after ${turns(stops[0].after)}.` : `You stopped ${stops.length} times.`,
      cue: `Your plan ran out after ${turns(stops[0].after)}. Plan past that point on the next one.`
    }
  }
  if (tooLong) return { clean, stops: 0, headline: 'In one go, but the long way.', cue: `${turns(extra)} more than needed. Look for two edges that one turn solves together.` }
  return { clean, stops: 0, headline: 'In one go.', cue: shortest !== undefined && extra === 0 ? 'And there is no shorter cross for that scramble.' : 'Same again.' }
}

export type Milestone = { name: 'cross' | 'pair'; index: number; /** Which pair it is, when only a part of the solve is shown. */ pair?: number }

export function gradeFlow(rung: Rung, times: number[], reached: Milestone[]): Verdict {
  const stops = stopsIn(times)
  const joins = reached.filter((entry) => entry.index < times.length)
  const between = joins.filter((join) => stops.some((stop) => stop.after === join.index))
  const clean = between.length <= rung.maxStops
  if (between.length) {
    const [first] = between
    const next = PAIRS[joins.indexOf(first)] ?? 'next'
    return {
      clean, stops: between.length,
      headline: first.name === 'cross' ? 'You stopped after the cross.' : `You stopped before the ${next} pair.`,
      cue: first.name === 'cross' ? 'Find the first pair during inspection and keep it in mind while you turn the cross.' : 'Slow down the pair before it, and use that time to look for the next one.'
    }
  }
  return {
    clean, stops: 0, headline: 'No stop between the pairs.',
    cue: stops.length ? 'You did stop inside a pair. Turn slower and it goes away.' : 'Keep exactly that pace.'
  }
}

export type CaseAim = { goal: 'whole' } | { goal: 'pace'; turnMs: number } | { goal: 'short'; turns: number }

export function gradeCase(caseId: string, times: number[], seeMs: number, usualSeeMs: number, aim: CaseAim = { goal: 'whole' }): Verdict {
  const name = caseLabel(caseId)
  const stops = stopsIn(times)
  if (stops.length) return { clean: false, stops: stops.length, headline: `${sentence(name)} broke after ${turns(stops[0].after)}.`, cue: 'Go slower than feels natural, all the way through.' }
  if (aim.goal === 'short') {
    const extra = times.length - aim.turns
    if (extra > SPARE_TURNS) return { clean: false, stops: 0, headline: 'You took the long way.', cue: 'Use the one on screen, every time. One pair, one solution.' }
    return { clean: true, stops: 0, headline: 'The short way, in one piece.', cue: 'Same solution next time.' }
  }
  if (aim.goal === 'pace') {
    const turnMs = times.length > 1 ? (times.at(-1)! - times[0]) / (times.length - 1) : 0
    if (turnMs > aim.turnMs) return { clean: false, stops: 0, headline: 'In one piece, at your old speed.', cue: 'Push the speed a little, even if it gets messy.' }
    return { clean: true, stops: 0, headline: `${sentence(name)}, quicker than usual.`, cue: 'Hold that speed.' }
  }
  if (seeMs > usualSeeMs) return { clean: false, stops: 0, headline: 'In one piece, but you hesitated first.', cue: 'Read the shape while the case before is still ending, then start at once.' }
  return { clean: true, stops: 0, headline: `${sentence(name)} in one piece.`, cue: 'Same solution next time.' }
}

/** Only the start counts: seeing it in time, without turning the top layer to check. */
export function gradeLook(caseId: string, times: number[], topTurns: number, seeMs: number, lookMs: number): Verdict {
  const name = sentence(caseLabel(caseId))
  const stops = stopsIn(times).length
  if (topTurns > 1) return { clean: false, stops, headline: 'You turned the top to check.', cue: `That was ${name}. Read it from where it sits, then start.` }
  if (seeMs > lookMs) return { clean: false, stops, headline: 'Too long a look.', cue: `That was ${name}. Read the top first, then one side.` }
  return { clean: true, stops, headline: 'Straight in.', cue: stops ? `${name}. It broke in the middle, but here only the start counts.` : `${name}. Next one.` }
}

export type Trace = { at: number[]; joins: Milestone[] }

export function solveTrace(solve: Pick<SolveRecord, 'moveOffsetsMs' | 'moves'>, stages: StageRecord[]): Trace | undefined {
  if (!solve.moveOffsetsMs?.length) return undefined
  const aligned = crossAlignment(solve, stages.find((stage) => stage.name === 'F2L 1'))
  const cross = stages.find((stage) => stage.name === 'Cross' && stage.moveCount > 0)
  // A pair that came free with the one before it has no turns and no mark, but it still counts.
  const pairs = stages.filter((stage) => stage.name.startsWith('F2L')).sort(order).map((stage, index) => ({ stage, pair: index + 1 })).filter(({ stage }) => stage.moveCount > 0)
  const joins: Milestone[] = [...(cross ? [{ name: 'cross' as const, index: cross.endEvent + 1 + aligned }] : []), ...pairs.map(({ stage, pair }) => ({ name: 'pair' as const, index: stage.endEvent + 1, pair }))]
  return { at: solve.moveOffsetsMs, joins: joins.sort((left, right) => left.index - right.index) }
}

const pairCue = (pair: number | undefined) => {
  if (!pair) return 'Look for the next pair while you insert.'
  return pair === 1 ? 'The longest stop was before the first pair. Find that pair in inspection.' : `The longest stop was before the ${PAIRS[pair - 1]} pair. Turn the pair before it slower and look ahead.`
}

export function gradeSolve(solve: Pick<SolveRecord, 'id' | 'moveOffsetsMs' | 'moves'>, stages: StageRecord[], focus: SkillId): Verdict {
  const reading = readSolve(solve, stages)
  if (!reading) return { clean: false, stops: 0, headline: 'Solve saved.', cue: 'There is no move timing on this one to coach from.' }
  const stops = reading.pairStops.length
  const broke = [reading.oll, reading.pll].find((entry) => entry && entry.stopsInside > 0 && entry.stage.caseId && !entry.stage.caseId.endsWith('-skip'))
  const broken = broke ? `${sentence(caseLabel(broke.stage.caseId!, broke.stage.caseName))} ${broke.stage.isTwoSteps ? 'took you two algorithms. One does it.' : 'broke in the middle.'}` : undefined
  if (focus === 'cross') {
    if (reading.crossStops > 0) return { clean: false, stops: reading.crossStops, headline: 'You stopped inside the cross.', cue: 'Take longer before you start. Inspection is not timed here.' }
    return { clean: true, stops: 0, headline: 'Cross in one go.', cue: stops ? pairCue(reading.longestPairStop?.pair) : broken ?? 'Nothing stopped you. Do it again.' }
  }
  if (stops <= 1) return { clean: true, stops, headline: stops ? 'Only one stop between pairs.' : 'No stop between pairs.', cue: reading.crossStops ? 'The cross still had a stop in it. Plan it to the end.' : broken ?? 'Do it again.' }
  return { clean: false, stops, headline: stops === 4 ? 'You stopped before every pair.' : `You stopped before ${stops} of the 4 pairs.`, cue: pairCue(reading.longestPairStop?.pair) }
}
