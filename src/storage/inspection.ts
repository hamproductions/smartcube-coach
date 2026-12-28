import { useSyncExternalStore } from 'react'
import { readPreferences, writePreference } from './preferences'

export type Inspection = { isOn: boolean; hasPenalties: boolean; hasSound: boolean }

const KEYS = { isOn: 'wcaInspection', hasPenalties: 'inspectionPenalties', hasSound: 'inspectionSound' } as const

let rules: Inspection = { isOn: false, hasPenalties: false, hasSound: false }
let isRead = false
const listeners = new Set<() => void>()
const put = (next: Inspection) => {
  rules = next
  for (const listener of listeners) listener()
}

/** Known at once, because the first turn of a solve cannot wait for the storage. */
export const inspectionRules = () => rules

export async function readInspection() {
  const saved = await readPreferences()
  isRead = true
  put({ isOn: saved.wcaInspection, hasPenalties: saved.inspectionPenalties, hasSound: saved.inspectionSound })
}

export async function setInspection(patch: Partial<Inspection>) {
  isRead = true
  put({ ...rules, ...patch })
  for (const key of Object.keys(patch) as Array<keyof Inspection>) await writePreference(KEYS[key], patch[key]!)
}

export function useInspection() {
  return useSyncExternalStore((listener) => {
    listeners.add(listener)
    if (!isRead) void readInspection().catch(() => undefined)
    return () => { listeners.delete(listener) }
  }, () => rules)
}
