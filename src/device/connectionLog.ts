export type ConnectionEntry = {
  at: number
  /** `dropped` is the cube leaving by itself, `rested` the app letting go of it, `closed` the solver doing so. */
  what: 'connected' | 'dropped' | 'rested' | 'closed'
  /** What was going on. */
  during: string
  /** How long it had been connected. */
  afterMs?: number
}

const KEY = 'smartcube-coach:connection-log'
const KEPT = 300

export function readConnectionLog(): ConnectionEntry[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') } catch { return [] }
}

/** Kept on this device only, so that "it keeps losing the cube" can be counted instead of guessed. */
export function noteConnection(what: ConnectionEntry['what'], during: string, now = Date.now()) {
  const log = readConnectionLog()
  const last = log.at(-1)
  const afterMs = what !== 'connected' && last?.what === 'connected' ? now - last.at : undefined
  try { localStorage.setItem(KEY, JSON.stringify([...log, { at: now, what, during, afterMs }].slice(-KEPT))) } catch { return }
}
