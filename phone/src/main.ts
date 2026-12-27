import { bleClientLink } from './bleClientLink'
import { host } from './host'
import { installWakeLock } from './keepAwake'
import { installWebBluetooth } from './webBluetooth'

installWebBluetooth(bleClientLink)
installWakeLock()
globalThis.cubeCoachPhone = host
await import('../../src/main')
