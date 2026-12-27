type InstallPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

export type InstallWay = 'android' | 'ios' | 'button' | 'mac-safari' | 'other' | 'installed'

const BUILDS = 'https://github.com/hamproductions/smartcube-coach/releases/download/app'
export const ANDROID_APP = `${BUILDS}/cube-coach.apk`
export const IOS_APP = `${BUILDS}/cube-coach.ipa`
export const IOS_INSTALL = `sidestore://install?url=${encodeURIComponent(IOS_APP)}`

/** The phone app is these same pages with the phone's own Bluetooth, see `phone/`. */
export const isPhoneApp = () => 'Capacitor' in window

let prompt: InstallPrompt | undefined
let installed = false
const listeners = new Set<() => void>()
const notify = () => { for (const listener of listeners) listener() }

export function watchForInstall() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    prompt = event as InstallPrompt
    notify()
  })
  window.addEventListener('appinstalled', () => {
    prompt = undefined
    installed = true
    notify()
  })
}

export function subscribeInstall(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function installWay(): InstallWay {
  if (installed || isPhoneApp() || window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone) return 'installed'
  const { userAgent, maxTouchPoints } = navigator
  if (/Android/.test(userAgent)) return 'android'
  if (/iPhone|iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'ios'
  if (prompt) return 'button'
  if (/Macintosh.*Version\/.*Safari/.test(userAgent)) return 'mac-safari'
  return 'other'
}

export async function installApp() {
  const waiting = prompt
  if (!waiting) return
  prompt = undefined
  await waiting.prompt()
  await waiting.userChoice
  notify()
}
