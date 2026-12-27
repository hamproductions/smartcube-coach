import { beforeEach, expect, it, vi } from 'vitest'
import type { CubeLink } from './link'
import { installWebBluetooth } from './webBluetooth'

const link = () => ({
  find: vi.fn(async () => ({ id: 'id-1', name: 'GANi4_0001' })),
  recall: vi.fn(async (_id: string) => true),
  open: vi.fn(async (_id: string, _onDrop: () => void) => undefined),
  close: vi.fn(async () => undefined), services: async () => [], listen: async () => undefined, silence: async () => undefined, write: async () => undefined
} satisfies CubeLink)

beforeEach(() => localStorage.clear())

it('knows no cube before the first search', async () => {
  const phone = link()
  installWebBluetooth(phone)
  expect(await navigator.bluetooth.getDevices()).toEqual([])
  expect(phone.recall).not.toHaveBeenCalled()
})

it('hands back the cube of an earlier visit without searching, and notices when it drops', async () => {
  installWebBluetooth(link())
  await navigator.bluetooth.requestDevice({ filters: [{ namePrefix: 'GAN' }] })

  const phone = link()
  installWebBluetooth(phone)
  const [device] = await navigator.bluetooth.getDevices()
  expect(phone.recall).toHaveBeenCalledWith('id-1')
  expect(phone.find).not.toHaveBeenCalled()
  expect(device.name).toBe('GANi4_0001')
  const dropped = vi.fn()
  device.addEventListener('gattserverdisconnected', dropped)
  await device.gatt!.connect()
  phone.open.mock.calls[0][1]()
  expect(dropped).toHaveBeenCalledOnce()
  expect(device.gatt!.connected).toBe(false)
})
