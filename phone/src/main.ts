import { Capacitor } from '@capacitor/core'
import { bleClientLink } from './bleClientLink'
import { host } from './host'
import { installWakeLock } from './keepAwake'
import { installPrint } from './print'
import { shell } from './shell'
import { confirm, follow } from './updates'
import { installWebBluetooth } from './webBluetooth'

/** `check-updates.ts` tries the updates with a website of its own. */
const SITE = import.meta.env.VITE_UPDATES ?? 'https://hamproductions.github.io/smartcube-coach/phone/'

installWebBluetooth(bleClientLink)
installWakeLock()
installPrint()
globalThis.cubeCoachPhone = host
await import('../../src/main')

if (Capacitor.isPluginAvailable('Updates')) {
  const [{ repositories }, { busyWith }] = await Promise.all([import('../../src/storage/database'), import('../../src/app/busy')])
  void confirm(shell, () => repositories.settings.get('preferences')).then(() => follow(shell, SITE, busyWith)).catch(() => undefined)
}
