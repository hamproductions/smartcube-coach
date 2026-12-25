import type { ComponentType } from 'react'
import { CrossSheet } from './CrossSheet'
import { InsertsSheet } from './InsertsSheet'
import { PllTwoSidesSheet } from './PllTwoSidesSheet'
import { TriggersSheet } from './TriggersSheet'

export const SKILL_SHEETS: Record<string, ComponentType> = {
  cross: CrossSheet,
  inserts: InsertsSheet,
  'pll-two-sides': PllTwoSidesSheet,
  triggers: TriggersSheet
}
