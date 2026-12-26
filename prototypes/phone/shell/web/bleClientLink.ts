import { BleClient } from '@capacitor-community/bluetooth-le'
import type { CubeLink } from './link'

const SCAN_MS = 8000

export const bleClientLink: CubeLink = {
  async find(options) {
    await BleClient.initialize({ androidNeverForLocation: true })
    const prefixes = (options.filters ?? []).flatMap((filter) => filter.namePrefix ?? filter.name ?? [])
    return new Promise((resolve, reject) => {
      const giveUp = setTimeout(() => { void BleClient.stopLEScan(); reject(new DOMException('No cube found. Turn a side to wake it up.', 'NotFoundError')) }, SCAN_MS)
      void BleClient.requestLEScan({ allowDuplicates: true }, (result) => {
        const name = result.localName ?? result.device.name ?? ''
        if (!prefixes.some((prefix) => name.startsWith(prefix))) return
        const manufacturerData = Object.entries(result.manufacturerData ?? {}).map(([id, value]): [number, DataView] => [Number(id), value])
        if (!manufacturerData.length) return
        clearTimeout(giveUp)
        void BleClient.stopLEScan().then(() => resolve({ id: result.device.deviceId, name, manufacturerData: new Map(manufacturerData) }))
      }).catch(reject)
    })
  },
  open: (id, onDrop) => BleClient.connect(id, onDrop),
  close: (id) => BleClient.disconnect(id),
  services: (id) => BleClient.getServices(id),
  listen: (id, service, characteristic, onValue) => BleClient.startNotifications(id, service, characteristic, onValue),
  silence: (id, service, characteristic) => BleClient.stopNotifications(id, service, characteristic),
  write: (id, service, characteristic, value) => BleClient.write(id, service, characteristic, value)
}
