import { useEffect, useSyncExternalStore } from 'react'

const SHOWN_AFTER_TOUCH_MS = 6000

export type Aside = 'here' | 'gone' | 'gone-black'

let aside: Aside = 'here'
const listeners = new Set<() => void>()
const put = (next: Aside) => {
  if (next === aside) return
  aside = next
  for (const listener of listeners) listener()
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** What the page has asked of everything that is not the cube, the scramble or the time. */
export const useAside = () => useSyncExternalStore(subscribe, () => aside)

/** While both hands are busy the bar and the extras leave the screen. A touch or a key brings them back for a moment. */
export function useStepAside(isBusy: boolean, isBlack = false) {
  useEffect(() => {
    if (!isBusy) return
    const gone = isBlack ? 'gone-black' : 'gone'
    let timer: number | undefined
    const show = () => {
      put('here')
      window.clearTimeout(timer)
      timer = window.setTimeout(() => put(gone), SHOWN_AFTER_TOUCH_MS)
    }
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Tab') show() }
    put(gone)
    window.addEventListener('pointerdown', show, true)
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointerdown', show, true)
      window.removeEventListener('keydown', onKey, true)
      put('here')
    }
  }, [isBusy, isBlack])
}
