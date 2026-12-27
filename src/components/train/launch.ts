import { navigate } from '../../app/route'
import { clearPlanHandoff, setPlanHandoff } from '../../coaching/handoff'
import type { PlanPreset } from '../../coaching/plan'
import { repositories } from '../../storage/database'
import type { CaseSet } from './cases/catalogue'
import { CHOICE_KEY, FIRST_CHOICE, type Choice } from './remote/choice'

async function openCases(patch: Partial<Choice>, ids: string[]) {
  if (ids.length) setPlanHandoff({ trainer: 'cases', caseIds: ids })
  const stored = await repositories.settings.get(CHOICE_KEY)
  const previous = stored && typeof stored.value === 'object' && stored.value ? stored.value : FIRST_CHOICE
  await repositories.settings.put({ key: CHOICE_KEY, value: { ...previous, subset: 'All', learning: 'All', ...patch } })
}

async function prepare(preset: PlanPreset | undefined) {
  clearPlanHandoff()
  if (preset?.kind === 'cases') {
    if (preset.mode === 'Recognize') setPlanHandoff({ trainer: 'name-the-case', set: preset.set, caseIds: preset.ids })
    else await openCases({ set: preset.set as CaseSet, algorithm: preset.mode === 'Learn' }, preset.ids)
  }
  if (preset?.kind === 'time-attack') {
    const stored = await repositories.settings.get('trainer-time-attack')
    const previous = stored && typeof stored.value === 'object' && stored.value ? stored.value : {}
    await repositories.settings.put({ key: 'trainer-time-attack', value: { ...previous, set: preset.set, order: preset.ids } })
  }
  if (preset?.kind === 'f2l') {
    await openCases({ set: 'F2L', order: 'slow', algorithm: true }, preset.ids)
  }
  if (preset?.kind === 'cross-goal') setPlanHandoff({ trainer: 'cross-goal', pairs: preset.pairs })
}

/** Opens a trainer already set to these cases. */
export async function launchDrill(trainer: string, preset?: PlanPreset) {
  const prepared = prepare(preset).catch(() => undefined)
  if (preset && preset.kind !== 'cross-goal') await prepared
  navigate({ section: 'train', detail: preset?.kind === 'cases' && preset.mode === 'Recognize' ? 'name-the-case' : trainer })
}
