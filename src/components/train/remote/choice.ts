import type { AlgorithmRecord } from '../../../domain/models'
import type { LearningStateFilter } from '../../../domain/training'
import { narrowCases, type CaseSet } from '../cases/catalogue'
import type { F2lOrder } from '../f2l/queue'

export type Choice = {
  set: CaseSet
  subset: string
  learning: LearningStateFilter
  /** Cases picked by hand, for each set. None means all of them. */
  picked: Partial<Record<CaseSet, string[]>>
  order: F2lOrder
  failedFirst: boolean
  algorithm: boolean
}

export const CHOICE_KEY = 'trainer-cases'

export const FIRST_CHOICE: Choice = { set: 'PLL', subset: 'All', learning: 'All', picked: {}, order: 'smart', failedFirst: false, algorithm: false }

export function chosenCases(choice: Choice, algorithms: AlgorithmRecord[]) {
  const narrowed = narrowCases(choice.set, algorithms, choice.subset, choice.learning)
  const picked = new Set(choice.picked[choice.set])
  const byHand = picked.size ? narrowed.inSet.filter((record) => picked.has(record.id)) : []
  return { ...narrowed, byHand, pool: byHand.length ? byHand : narrowed.cases }
}
