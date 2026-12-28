import { navigate } from '../../app/route'
import { repositories } from '../../storage/database'
import type { SessionPlan } from '../compose'
import { dayOf } from '../mastery'
import { SITTING_GAP_MS, type Focus } from '../round'
import type { RunProgress } from './engine'

export type RunKind = 'session' | 'drill'
export type SavedRun = { id: string; plan: SessionPlan; progress?: RunProgress; savedAt: number; finished?: boolean }

const KEYS: Record<RunKind, string> = { session: 'coach.run', drill: 'coach.drill' }
const DONE = 'coach.done'
const ROUND_DRILL = 'coach.round.drill'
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
  if (run.finished && run.plan.reason && run.progress?.results.length) await tellDrill(run.plan.reason)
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
type Reason = Omit<Focus, 'at'>
const listeners = new Set<() => void>()

/** The drill that was done for what the coach saw. Solve may be open already when it is written. */
export async function tellDrill(reason: Reason) {
  await repositories.settings.put({ key: ROUND_DRILL, value: { ...reason, at: Date.now() } })
  await repositories.settings.remove(ORDER_WANTED)
  for (const listener of listeners) listener()
}

export const lastDrill = async () => (await repositories.settings.get(ROUND_DRILL))?.value as Focus | undefined

export function subscribeDrill(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export const wantOrderDrill = (reason: Omit<Reason, 'kind'>) => repositories.settings.put({ key: ORDER_WANTED, value: { ...reason, kind: 'order', at: Date.now() } satisfies Focus })

/** A wish is good for the same sitting. After that the pairs are practised for their own sake. */
export async function orderDrillDone() {
  const wanted = (await repositories.settings.get(ORDER_WANTED))?.value as Focus | undefined
  if (!wanted) return
  if (Date.now() - wanted.at < SITTING_GAP_MS) return tellDrill(wanted)
  await repositories.settings.remove(ORDER_WANTED)
}
