type InstallPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

export type InstallWay = 'button' | 'ios' | 'mac-safari' | 'other' | 'installed'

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
  if (installed || 'Capacitor' in window || window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone) return 'installed'
  if (prompt) return 'button'
  const { userAgent, maxTouchPoints } = navigator
  if (/iPhone|iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'ios'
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
