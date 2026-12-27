import type { CubeLink } from './link'

const LAST_DEVICE = 'cube-coach-phone:last-device'

/** The part of Web Bluetooth the app uses, on top of the phone's own Bluetooth. The app itself stays unchanged. */
export function installWebBluetooth(link: CubeLink) {
  const deviceFrom = (found: Awaited<ReturnType<CubeLink['find']>>) => {
    const device = new EventTarget() as unknown as Record<string, unknown> & EventTarget
    const dropped = () => {
      if (!server.connected) return
      server.connected = false
      device.dispatchEvent(new Event('gattserverdisconnected'))
    }
    const characteristic = (service: { uuid: string; device: unknown }, entry: { uuid: string; properties: object }) => {
      const target = new EventTarget() as unknown as Record<string, unknown> & EventTarget
      const write = (value: BufferSource) => link.write(found.id, service.uuid, entry.uuid, ArrayBuffer.isView(value) ? new DataView(value.buffer, value.byteOffset, value.byteLength) : new DataView(value))
      return Object.assign(target, {
        uuid: entry.uuid,
        service,
        properties: entry.properties,
        value: undefined as DataView | undefined,
        startNotifications: async () => {
          await link.listen(found.id, service.uuid, entry.uuid, (value) => {
            target.value = value
            target.dispatchEvent(new Event('characteristicvaluechanged'))
          })
          return target
        },
        stopNotifications: async () => { await link.silence(found.id, service.uuid, entry.uuid); return target },
        writeValue: write,
        writeValueWithResponse: write,
        writeValueWithoutResponse: write
      })
    }
    let services: ReturnType<typeof wrap>[] | undefined
    const wrap = (entry: Awaited<ReturnType<CubeLink['services']>>[number]) => {
      const service = { uuid: entry.uuid, device }
      const characteristics = entry.characteristics.map((item) => characteristic(service, item))
      return Object.assign(service, {
        getCharacteristics: async () => characteristics,
        getCharacteristic: async (uuid: string) => {
          const match = characteristics.find((item) => item.uuid.toLowerCase() === uuid.toLowerCase())
          if (!match) throw new DOMException(`No characteristic ${uuid}`, 'NotFoundError')
          return match
        }
      })
    }
    const server = {
      device,
      connected: false,
      connect: async () => {
        if (!server.connected) {
          await link.open(found.id, dropped)
          server.connected = true
        }
        return server
      },
      disconnect: () => { if (server.connected) void link.close(found.id).finally(dropped) },
      getPrimaryServices: async () => (services ??= (await link.services(found.id)).map(wrap)),
      getPrimaryService: async (uuid: string) => {
        const match = (await server.getPrimaryServices()).find((item) => item.uuid.toLowerCase() === uuid.toLowerCase())
        if (!match) throw new DOMException(`No service ${uuid}`, 'NotFoundError')
        return match
      }
    }
    Object.assign(device, { id: found.id, name: found.name, gatt: server })
    if (found.manufacturerData) {
      device.watchAdvertisements = async () => {
        queueMicrotask(() => device.dispatchEvent(Object.assign(new Event('advertisementreceived'), { manufacturerData: found.manufacturerData })))
      }
    }
    return device
  }
  const requestDevice = async (options: RequestDeviceOptions) => {
    const found = await link.find(options)
    localStorage.setItem(LAST_DEVICE, JSON.stringify({ id: found.id, name: found.name }))
    return deviceFrom(found)
  }
  const getDevices = async () => {
    const last = JSON.parse(localStorage.getItem(LAST_DEVICE) ?? 'null') as { id: string; name: string } | null
    return last && await link.recall?.(last.id) ? [deviceFrom(last)] : []
  }
  Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { requestDevice, getDevices, getAvailability: async () => true } })
}
