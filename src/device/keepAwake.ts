import { useEffect } from 'react'

/** Keeps the screen on. Both hands are on the cube, so nobody touches the screen for minutes. */
export function useKeepAwake(active: boolean) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return
    let lock: WakeLockSentinel | undefined
    let over = false
    const ask = () => {
      if (document.visibilityState !== 'visible') return
      void navigator.wakeLock.request('screen').then((next) => {
        if (over) void next.release()
        else lock = next
      }).catch(() => undefined)
    }
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => {
      over = true
      document.removeEventListener('visibilitychange', ask)
      void lock?.release().catch(() => undefined)
    }
  }, [active])
}
