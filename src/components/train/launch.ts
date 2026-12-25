import { navigate } from '../../app/route'
import { clearPlanHandoff, setPlanHandoff } from '../../coaching/handoff'
import type { PlanPreset } from '../../coaching/plan'
import { repositories } from '../../storage/database'
import { writeChoice, writeIdList } from './f2l/remember'

async function prepare(preset: PlanPreset | undefined) {
  clearPlanHandoff()
  if (preset?.kind === 'cases') {
    await repositories.settings.put({ key: 'trainer-cases', value: { set: preset.set, subset: 'All', learning: 'All', mode: preset.mode, chosen: true } })
    setPlanHandoff({ trainer: 'cases', caseIds: preset.ids })
  }
  if (preset?.kind === 'time-attack') {
    const stored = await repositories.settings.get('trainer-time-attack')
    const previous = stored && typeof stored.value === 'object' && stored.value ? stored.value : {}
    await repositories.settings.put({ key: 'trainer-time-attack', value: { ...previous, set: preset.set, order: preset.ids } })
  }
  if (preset?.kind === 'f2l') {
    writeIdList('f2l-cube:cases', preset.ids)
    writeChoice('f2l-cube:order', 'slow')
  }
  if (preset?.kind === 'cross-goal') setPlanHandoff({ trainer: 'cross-goal', pairs: preset.pairs })
}

/** Opens a trainer already set to these cases. */
export async function launchDrill(trainer: string, preset?: PlanPreset) {
  const prepared = prepare(preset).catch(() => undefined)
  // The trainer reads what is written here after it, and says that it is loading. A run against
  // the clock changes a stored list, so that one has to be finished first.
  if (preset?.kind === 'time-attack') await prepared
  navigate({ section: 'train', detail: trainer })
}
