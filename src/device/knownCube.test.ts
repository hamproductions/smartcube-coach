import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import type { CubeEvent } from './inputSource'
import { installMockBluetoothFromFixture, type FixtureSession } from './vendor'
import { bluetoothSource } from './sources'
import { connectWebCube, forgetLastCube, lastCube } from './webBluetooth'

const fixture = JSON.parse(readFileSync(join(__dirname, '../../node_modules/smartcube-web-bluetooth/captures/fixture_GANi4_A26E_gan-gen4_2026-04-14T11-38-02.json'), 'utf8')) as FixtureSession

/** The recorded cube, which also takes questions that were not asked on the day of the recording. */
function recordedCube() {
  const { device, replayer } = installMockBluetoothFromFixture(fixture)
  const write = replayer.onWrite.bind(replayer)
  replayer.onWrite = (...question) => { try { write(...question) } catch { return } }
  return device
}

afterEach(() => localStorage.clear())

it('connects a known cube through the real library without the picker, and leaves the picker as it was', async () => {
  const device = recordedCube()
  const picker = vi.fn(async () => device)
  Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { requestDevice: picker, getDevices: async () => [device] } })
  const events: CubeEvent[] = []

  const first = await connectWebCube((event) => { events.push(event) }, () => undefined, { manualMac: fixture.device.mac, requestInitialState: false })
  expect(picker).toHaveBeenCalledTimes(1)
  expect(navigator.bluetooth.requestDevice).toBe(picker)
  expect(first.device).toBe(device)
  expect(await lastCube()).toBe(device)

  const again = recordedCube()
  Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { requestDevice: picker, getDevices: async () => [again] } })
  const heard: CubeEvent[] = []
  const second = connectWebCube((event) => { heard.push(event) }, () => undefined, { device: again })
  await vi.waitFor(() => expect(navigator.bluetooth.requestDevice).toBe(picker))
  expect(await second).toMatchObject({ mac: fixture.device.mac, device: again })
  await vi.waitFor(() => expect(heard.some((event) => event.type === 'FACELETS')).toBe(true))
  expect(picker).toHaveBeenCalledTimes(1)

  forgetLastCube()
  expect(await lastCube()).toBeUndefined()
}, 30_000)

it('comes back through the source a connection leaves behind', async () => {
  const device = recordedCube()
  const picker = vi.fn(async () => device)
  Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { requestDevice: picker } })
  const first = await bluetoothSource({ manualMac: fixture.device.mac }).start(() => undefined, () => undefined)
  expect(first).toMatchObject({ provenance: 'cube', deviceId: device.id })
  const again = await first.resume!.start(() => undefined, () => undefined)
  expect(again).toMatchObject({ name: first.name, deviceId: device.id })
  expect(picker).toHaveBeenCalledTimes(1)
}, 30_000)
