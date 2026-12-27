import { useSyncExternalStore } from 'react'
import { isKind, type SolveKind } from '../domain/solveKind'
import { DEFAULT_SESSION_ID } from '../domain/sessions'

const KEY = 'solve.kind'
const FORGET_MS = 45 * 60_000
const listeners = new Set<() => void>()

/** After a break it is normal again, so a switch that was forgotten spoils nothing the next day. */
export function currentKind(now = Date.now()): SolveKind {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { kind: string; at: number } | null
    return stored && isKind(stored.kind) && now - stored.at < FORGET_MS ? stored.kind : DEFAULT_SESSION_ID
  } catch { return DEFAULT_SESSION_ID }
}

export function setCurrentKind(kind: SolveKind) {
  try {
    if (kind === DEFAULT_SESSION_ID) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, JSON.stringify({ kind, at: Date.now() }))
  } catch { /* Without storage every solve is a normal one. */ }
  for (const listener of listeners) listener()
}

/** The kind of the solve that was just finished. It stays set as long as solves keep coming. */
export function kindForSolve() {
  const kind = currentKind()
  if (kind !== DEFAULT_SESSION_ID) setCurrentKind(kind)
  return kind
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  document.addEventListener('visibilitychange', listener)
  return () => {
    listeners.delete(listener)
    document.removeEventListener('visibilitychange', listener)
  }
}

export const useCurrentKind = () => useSyncExternalStore(subscribe, () => currentKind())
