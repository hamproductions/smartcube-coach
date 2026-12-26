import { bleClientLink } from './bleClientLink'
import { installWebBluetooth } from './webBluetooth'

installWebBluetooth(bleClientLink)
location.hash = '#/solve'
await import('../../../../src/main')
