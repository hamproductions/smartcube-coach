import { Capacitor } from '@capacitor/core'
import { KeepAwake } from '@capacitor-community/keep-awake'

/** The phone's own way to keep the screen on, behind the web's name for it. */
export function installWakeLock() {
  if (!Capacitor.isNativePlatform()) return
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: {
      request: async () => {
        await KeepAwake.keepAwake()
        return { release: () => KeepAwake.allowSleep() }
      }
    }
  })
}
