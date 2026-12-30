import { useSyncExternalStore } from 'react'

const KEY = 'smartcube.letter-keys'
const listeners = new Set<() => void>()
const saved = () => {
  try { return window.localStorage.getItem(KEY) !== 'off' } catch { return true }
}
let isOn = saved()

/** Without storage it holds until the app is closed. */
export function setLetterKeys(on: boolean) {
  isOn = on
  try { window.localStorage.setItem(KEY, on ? 'on' : 'off') } catch { /* `isOn` already knows. */ }
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Speech input types letters, so whoever speaks to the computer switches these keys off. Space, Enter and the arrows stay. */
export const useLetterKeys = () => useSyncExternalStore(subscribe, () => isOn)

export const isLetterKeyOff = (event: KeyboardEvent) => event.key.length === 1 && event.key !== ' ' && !isOn
