import { navigate } from '../../app/route'
import { repositories } from '../../storage/database'
import type { SessionPlan } from '../compose'
import { dayOf } from '../mastery'
import type { RunProgress } from './engine'

export type RunKind = 'session' | 'drill'
export type SavedRun = { id: string; plan: SessionPlan; progress?: RunProgress; savedAt: number; finished?: boolean }

const KEYS: Record<RunKind, string> = { session: 'coach.run', drill: 'coach.drill' }
const DONE = 'coach.done'
export const ROUND_DRILL = 'coach.round.drill'
const kindOf = (plan: SessionPlan): RunKind => (plan.size === 'spot' ? 'drill' : 'session')

let paused = false

/** Stopping by hand means the next turn of the cube is not a wish to carry on. */
export const pauseRun = (value = true) => { paused = value }
export const isPaused = () => paused

export async function readRun(kind: RunKind) {
  return (await repositories.settings.get(KEYS[kind]))?.value as SavedRun | undefined
}

export const isOpen = (run: SavedRun | undefined, now = Date.now()): run is SavedRun => Boolean(run && !run.finished && dayOf(run.savedAt) === dayOf(now))

export const isResumable = (run: SavedRun | undefined, now = Date.now()): run is SavedRun =>
  isOpen(run, now) && Boolean(run.progress?.results.length)

export async function saveRun(run: SavedRun) {
  await repositories.settings.put({ key: KEYS[kindOf(run.plan)], value: { ...run, savedAt: Date.now() } })
  if (run.finished && run.plan.reason && run.progress?.results.length) await repositories.settings.put({ key: ROUND_DRILL, value: { ...run.plan.reason, at: Date.now() } })
  if (run.finished && kindOf(run.plan) === 'session' && run.progress?.results.length) await repositories.settings.put({ key: DONE, value: Date.now() })
}

export async function dropRun() {
  await repositories.settings.remove(KEYS.session)
}

export async function sessionDoneToday(now = Date.now()) {
  const at = (await repositories.settings.get(DONE))?.value
  return typeof at === 'number' && dayOf(at) === dayOf(now)
}

export async function createRun(plan: SessionPlan): Promise<SavedRun> {
  const run = { id: crypto.randomUUID(), plan, savedAt: Date.now() }
  await saveRun(run)
  return run
}

export async function startRun(plan: SessionPlan) {
  paused = false
  await createRun(plan)
  navigate({ section: 'coach', detail: kindOf(plan) })
}

/** The drill for the order of pairs is on Train. It counts as done with the first cube tried there, not with opening it. */
const ORDER_WANTED = 'coach.round.order'

export const wantOrderDrill = (reason: { shown: number; of: number }) => repositories.settings.put({ key: ORDER_WANTED, value: reason })

export async function orderDrillDone() {
  const wanted = (await repositories.settings.get(ORDER_WANTED))?.value as { shown: number; of: number } | undefined
  if (!wanted) return
  await repositories.settings.put({ key: ROUND_DRILL, value: { kind: 'order', ...wanted, at: Date.now() } })
  await repositories.settings.remove(ORDER_WANTED)
}
