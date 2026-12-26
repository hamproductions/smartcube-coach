import type { SolveRecord } from '../domain/models'
import { repositories } from './database'

export type Unsaved = { solves: SolveRecord[]; reason: string }

let unsaved: Unsaved = { solves: [], reason: '' }
const listeners = new Set<() => void>()

function change(next: Unsaved) {
  unsaved = next
  for (const listener of listeners) listener()
}

export const getUnsaved = () => unsaved

export function subscribeUnsaved(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** A solve the storage refuses stays in memory and on screen until it is saved. */
export async function saveSolve(record: SolveRecord) {
  try {
    await repositories.solves.put(record)
  } catch (error) {
    const others = unsaved.solves.filter((solve) => solve.id !== record.id)
    change({ solves: [...others, record], reason: error instanceof Error ? error.message : String(error) })
    throw error
  }
  if (unsaved.solves.some((solve) => solve.id === record.id)) change({ ...unsaved, solves: unsaved.solves.filter((solve) => solve.id !== record.id) })
}

export async function saveUnsaved() {
  const saved: SolveRecord[] = []
  for (const solve of unsaved.solves) {
    await saveSolve(solve).then(() => { saved.push(solve) }, () => undefined)
  }
  return saved
}
