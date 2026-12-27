import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import type { CubeEvent } from './inputSource'
import { installMockBluetoothFromFixture, type FixtureSession } from './vendor'
import { connectWebCube, forgetLastCube, lastCube } from './webBluetooth'

const fixture = JSON.parse(readFileSync(join(__dirname, '../../node_modules/smartcube-web-bluetooth/captures/fixture_GANi4_A26E_gan-gen4_2026-04-14T11-38-02.json'), 'utf8')) as FixtureSession

afterEach(() => localStorage.clear())

it('connects a known cube through the real library without the picker, and leaves the picker as it was', async () => {
  const { device } = installMockBluetoothFromFixture(fixture)
  const picker = vi.fn(async () => device)
  Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { requestDevice: picker, getDevices: async () => [device] } })
  const events: CubeEvent[] = []

  const first = await connectWebCube((event) => { events.push(event) }, () => undefined, { manualMac: fixture.device.mac, requestInitialState: false })
  expect(picker).toHaveBeenCalledTimes(1)
  expect(navigator.bluetooth.requestDevice).toBe(picker)
  expect(first.device).toBe(device)
  expect(await lastCube()).toBe(device)

  installMockBluetoothFromFixture(fixture)
  Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: { requestDevice: picker, getDevices: async () => [device] } })
  const search = connectWebCube(() => undefined, () => undefined, { device, requestInitialState: false }).catch(() => undefined)
  await vi.waitFor(() => expect(navigator.bluetooth.requestDevice).toBe(picker))
  await search
  expect(picker).toHaveBeenCalledTimes(1)

  forgetLastCube()
  expect(await lastCube()).toBeUndefined()
}, 30_000)
