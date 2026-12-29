import { buildInsights, type Insight } from '../domain/coachInsights'
import type { SolveRecord, StageRecord } from '../domain/models'
import { recentStages } from '../domain/recentStages'
import { readRoad } from './road'

/** The hands, judged like on the road to sub-10, so that the two never disagree. */
function slowHands(solves: SolveRecord[]): Insight | undefined {
  const road = readRoad(solves)
  if (!road?.target || road.lever !== 'pace') return undefined
  const { form, target } = road
  return {
    id: 'slow-hands',
    headline: `Your hands are the largest gap to sub-${target.seconds}`,
    evidence: `Between your stops you turn ${form.pace.toFixed(1)} times a second. The step to sub-${target.seconds} asks for ${target.pace.toFixed(1)}.`,
    savingMs: road.checks.find(({ lever }) => lever === 'pace')?.costMs,
    action: 'Learn the finger tricks for the algorithms that run slowest, then run them against a target time.',
    trainer: 'time-attack'
  }
}

/** What to work on, largest saving first, read from the last hundred solves. */
export function insightsFrom(solves: SolveRecord[], stages: StageRecord[]): Insight[] {
  const hands = slowHands(solves)
  return [...buildInsights(recentStages(solves, stages)), ...(hands ? [hands] : [])].sort((left, right) => (right.savingMs ?? 0) - (left.savingMs ?? 0))
}
