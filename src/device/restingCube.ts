import { useEffect, useRef } from 'react'
import { isPhoneApp } from '../pwa/install'
import type { CubeEvent, CubeInputHandle } from './inputSource'

/** acubemy lets the screen sleep after five minutes without anybody doing anything, and with it the cube. */
const REST_AFTER_MS = 5 * 60_000
const LOOK_EVERY_MS = 10_000
/** A case that was started before the app was put away is over by then. A solve is not. */
const PUT_AWAY_MS = 60_000

const holders = new Set<symbol>()
export const isCubeInUse = () => holders.size > 0

/** A case or a memo that has started keeps the cube, however long it takes. */
export function useCubeInUse(isStarted: boolean) {
  useEffect(() => {
    if (!isStarted) return
    const holder = Symbol('in use')
    holders.add(holder)
    return () => { holders.delete(holder) }
  }, [isStarted])
}

/**
 * Lets go of a cube nobody turns, so that it can sleep, and of every cube when the phone app is put away: there the page
 * stops running at once, and a cube that is still connected stays awake for hours.
 */
export function useRestingCube(handle: CubeInputHandle | undefined, subscribe: (listener: (event: CubeEvent) => void) => () => void, isBusy: () => 'solve' | 'started' | undefined, rest: () => void) {
  const run = useRef({ isBusy, rest })
  run.current = { isBusy, rest }
  useEffect(() => {
    if (!handle || handle.provenance !== 'cube') return
    let last = Date.now()
    const letGo = () => { if (!run.current.isBusy()) run.current.rest() }
    const stop = subscribe((event) => { if (event.type === 'MOVE') last = Date.now() })
    const timer = window.setInterval(() => { if (Date.now() - last >= REST_AFTER_MS) letGo() }, LOOK_EVERY_MS)
    let away: number | undefined
    const onHidden = () => {
      window.clearTimeout(away)
      if (document.visibilityState !== 'hidden' || !isPhoneApp()) return
      letGo()
      away = window.setTimeout(() => { if (document.visibilityState === 'hidden' && run.current.isBusy() !== 'solve') run.current.rest() }, PUT_AWAY_MS)
    }
    const onLeave = () => { void handle.stop().catch(() => undefined) }
    document.addEventListener('visibilitychange', onHidden)
    window.addEventListener('pagehide', onLeave)
    return () => {
      stop()
      window.clearInterval(timer)
      window.clearTimeout(away)
      document.removeEventListener('visibilitychange', onHidden)
      window.removeEventListener('pagehide', onLeave)
    }
  }, [handle, subscribe])
}
