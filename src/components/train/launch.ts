import { navigate } from '../../app/route'
import { clearPlanHandoff, setPlanHandoff } from '../../coaching/handoff'
import type { PlanPreset } from '../../coaching/plan'
import { repositories } from '../../storage/database'
import type { CaseSet } from './cases/catalogue'
import { CHOICE_KEY, FIRST_CHOICE, type Choice } from './remote/choice'

const WAY = { Learn: 'learn', Drill: 'drill', Recognize: 'name' } as const

/** Certain cases are handed over with their way to practise, which is gone after the visit. A whole set is a choice that stays. */
async function openCases(patch: Partial<Choice>, ids: string[], way: 'learn' | 'drill' | 'name') {
  if (ids.length) setPlanHandoff({ trainer: 'cases', caseIds: ids, way })
  const stored = await repositories.settings.get(CHOICE_KEY)
  const previous = stored && typeof stored.value === 'object' && stored.value ? stored.value : FIRST_CHOICE
  await repositories.settings.put({ key: CHOICE_KEY, value: { ...previous, subset: 'All', learning: 'All', ...patch, ...(ids.length ? {} : { way, yours: false }) } })
}

async function prepare(preset: PlanPreset | undefined) {
  clearPlanHandoff()
  if (preset?.kind === 'cases') {
    await openCases({ set: preset.set as CaseSet }, preset.ids, WAY[preset.mode])
  }
  if (preset?.kind === 'time-attack') {
    const stored = await repositories.settings.get('trainer-time-attack')
    const previous = stored && typeof stored.value === 'object' && stored.value ? stored.value : {}
    await repositories.settings.put({ key: 'trainer-time-attack', value: { ...previous, set: preset.set, order: preset.ids } })
  }
  if (preset?.kind === 'f2l') {
    await openCases({ set: 'F2L', order: 'slow' }, preset.ids, 'learn')
  }
  if (preset?.kind === 'cross-goal') setPlanHandoff({ trainer: 'cross-goal', pairs: preset.pairs })
}

/** Opens a trainer already set to these cases. */
export async function launchDrill(trainer: string, preset?: PlanPreset, item?: string) {
  const prepared = prepare(preset).catch(() => undefined)
  if (preset && preset.kind !== 'cross-goal') await prepared
  navigate({ section: 'train', detail: trainer, item })
}
