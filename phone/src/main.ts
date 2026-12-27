import { bleClientLink } from './bleClientLink'
import { installWebBluetooth } from './webBluetooth'

installWebBluetooth(bleClientLink)
await import('../../src/main')
