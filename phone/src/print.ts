import { Capacitor } from '@capacitor/core'
import { handOver } from './shell'

/** `window.print` does nothing in the web view of an app, so the phone prints the page. Android tells the page about it by itself. */
export function installPrint() {
  if (!Capacitor.isPluginAvailable('HandOver')) return
  const isApple = Capacitor.getPlatform() === 'ios'
  const print = async () => {
    if (isApple) window.dispatchEvent(new Event('beforeprint'))
    await handOver.print({ name: document.querySelector('h1')?.textContent || 'Cube Coach' }).catch(() => undefined)
    if (isApple) window.dispatchEvent(new Event('afterprint'))
  }
  window.print = () => void print()
}
