import { ollCases, pllCases } from '../domain/algorithmCatalogue'
import { TRIGGERS, backwards, chunks, mirrored, type Trigger } from '../domain/triggers'

export type TriggerSheetRow = { trigger: Trigger; back: string; mirror: string; cases: string[] }

/** Where the run stands on its own in the app's OLL and PLL algorithms, not inside a longer run. */
export const casesWith = (id: string) => [...ollCases, ...pllCases].filter((entry) => chunks(entry.algorithm).some((chunk) => chunk.trigger?.id === id)).map((entry) => entry.id)

export const TRIGGER_ROWS: TriggerSheetRow[] = TRIGGERS.filter((trigger) => !trigger.id.startsWith('left-')).map((trigger) => ({
  trigger, back: backwards(trigger.moves), mirror: mirrored(trigger.moves), cases: casesWith(trigger.id)
}))

export const nameOf = (moves: string) => TRIGGERS.find((trigger) => trigger.moves === moves)?.name
