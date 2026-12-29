import { BleClient } from '@capacitor-community/bluetooth-le'
import type { CubeLink } from './link'

const SCAN_MS = 8000
const ADDRESS_BYTES = 9

export const bleClientLink: CubeLink = {
  async recall(id) {
    await BleClient.initialize({ androidNeverForLocation: true })
    return (await BleClient.getDevices([id])).length > 0
  },
  async find(options) {
    await BleClient.initialize({ androidNeverForLocation: true })
    const prefixes = ('filters' in options ? options.filters : []).flatMap((filter) => filter.namePrefix ?? filter.name ?? [])
    return new Promise((resolve, reject) => {
      let seen: Awaited<ReturnType<CubeLink['find']>> | undefined
      const finish = async () => {
        clearTimeout(giveUp)
        await BleClient.stopLEScan().catch(() => undefined)
        if (seen) resolve(seen)
        else reject(new DOMException('No cube found. Turn a side to wake it up.', 'NotFoundError'))
      }
      const giveUp = setTimeout(() => void finish(), SCAN_MS)
      BleClient.requestLEScan({ allowDuplicates: true }, (result) => {
        const name = result.localName ?? result.device.name ?? ''
        if (!prefixes.some((prefix) => name.startsWith(prefix)) || (seen && seen.id !== result.device.deviceId)) return
        seen ??= { id: result.device.deviceId, name, manufacturerData: new Map() }
        for (const [id, value] of Object.entries(result.manufacturerData ?? {})) seen.manufacturerData!.set(Number(id), new DataView(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength)))
        if ([...seen.manufacturerData!.values()].some((value) => value.byteLength >= ADDRESS_BYTES)) void finish()
      }).catch((error) => { clearTimeout(giveUp); reject(error) })
    })
  },
  open: (id, onDrop) => BleClient.connect(id, onDrop),
  close: (id) => BleClient.disconnect(id),
  services: (id) => BleClient.getServices(id),
  listen: (id, service, characteristic, onValue) => BleClient.startNotifications(id, service, characteristic, onValue),
  silence: (id, service, characteristic) => BleClient.stopNotifications(id, service, characteristic),
  write: (id, service, characteristic, value) => BleClient.write(id, service, characteristic, value)
}
