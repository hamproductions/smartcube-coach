import type { AlgorithmRecord } from '../../../domain/models'
import type { LearningStateFilter } from '../../../domain/training'
import { narrowCases, recordSetFor, type CaseSet } from '../cases/catalogue'
import type { F2lOrder } from '../f2l/queue'

export type Choice = {
  set: CaseSet
  subset: string
  learning: LearningStateFilter
  /** Cases picked by hand, for each set. None means all of them. */
  picked: Partial<Record<CaseSet, string[]>>
  order: F2lOrder
  failedFirst: boolean
  /** Until there were ways to practise, this alone told Learn from Drill. */
  algorithm?: boolean
  way?: Way
  gyro?: boolean
  /** The cases that cost most in the solver's own solves, whatever set they are from. This is what Train opens with. */
  yours?: boolean
}

/** `covered`: the clock runs from the first sight of the case, and the first turn covers it. */
export type Way = 'learn' | 'drill' | 'covered' | 'name' | 'run'

export const WAYS: Array<{ way: Way; label: string }> = [{ way: 'learn', label: 'Learn' }, { way: 'drill', label: 'Drill' }, { way: 'covered', label: 'Covered' }, { way: 'name', label: 'Name it' }, { way: 'run', label: 'Time attack' }]

/** Pairs have no name that could be asked for. */
export const canName = (set: CaseSet) => recordSetFor(set) !== 'F2L'

export function wayOf({ way, algorithm, set }: Choice): Way {
  const chosen = way ?? (algorithm ? 'learn' : 'drill')
  return chosen === 'name' && !canName(set) ? 'drill' : chosen
}

export const CHOICE_KEY = 'trainer-cases'

export const FIRST_CHOICE: Choice = { set: 'PLL', subset: 'All', learning: 'All', picked: {}, order: 'smart', failedFirst: false }

export function chosenCases(choice: Choice, algorithms: AlgorithmRecord[]) {
  const narrowed = narrowCases(choice.set, algorithms, choice.subset, choice.learning)
  const picked = new Set(choice.picked[choice.set])
  const byHand = picked.size ? narrowed.inSet.filter((record) => picked.has(record.id)) : []
  return { ...narrowed, byHand, pool: byHand.length ? byHand : narrowed.cases }
}
