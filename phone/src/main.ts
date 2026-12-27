import { bleClientLink } from './bleClientLink'
import { installWakeLock } from './keepAwake'
import { installWebBluetooth } from './webBluetooth'

installWebBluetooth(bleClientLink)
installWakeLock()
await import('../../src/main')
