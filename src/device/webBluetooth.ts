import { loadSmartCubeApi, type SmartCubeConnection, type SmartCubeEvent } from './vendor'
import { describeConnectionFailure } from './connectionErrors'
import { normalizeCubeMac } from './mac'
import { probeGanMacFromName } from './ganMacProbe'

export type ConnectedCube = {
  name: string
  mac: string
  protocol: string
  capabilities: SmartCubeConnection['capabilities']
  device?: BluetoothDevice
  requestFacelets(): Promise<void>
  resetToSolved(): Promise<boolean>
  disconnect(): Promise<void>
}

const REMEMBERED_MAC = 'smartcube-coach:cube-mac:'

function rememberedMac(deviceName: string) {
  try {
    return deviceName ? localStorage.getItem(REMEMBERED_MAC + deviceName) : null
  } catch {
    return null
  }
}

function rememberMac(deviceName: string, mac: string) {
  try {
    if (deviceName && mac) localStorage.setItem(REMEMBERED_MAC + deviceName, mac)
  } catch {
    return
  }
}

function forgetMac(deviceName: string) {
  try {
    if (deviceName) localStorage.removeItem(REMEMBERED_MAC + deviceName)
  } catch {
    return
  }
}

const LAST_CUBE = 'smartcube-coach:last-cube'

/** The cube used last, when the browser or phone can hand it back without a picker. */
export async function lastCube(): Promise<BluetoothDevice | undefined> {
  try {
    const name = localStorage.getItem(LAST_CUBE)
    if (!name) return undefined
    return (await navigator.bluetooth?.getDevices?.())?.find((device) => device.name === name)
  } catch {
    return undefined
  }
}

/** Someone who disconnects on purpose may want the cube elsewhere, so it is not looked for again. */
export function forgetLastCube() {
  try { localStorage.removeItem(LAST_CUBE) } catch { return }
}

/**
 * The library always asks for a device, in the same breath as it is called. A known one is answered
 * here, so no picker opens, and the browser's own picker is back before anything else can run.
 */
function withDevice<Result>(known: BluetoothDevice | undefined, onPicked: (device: BluetoothDevice) => void, call: () => Result): Result {
  const { bluetooth } = navigator
  const own = Object.getOwnPropertyDescriptor(bluetooth, 'requestDevice')
  const ask = bluetooth.requestDevice
  const answer = async (options: RequestDeviceOptions) => {
    const device = known ?? await ask.call(bluetooth, options)
    onPicked(device)
    return device
  }
  Object.defineProperty(bluetooth, 'requestDevice', { configurable: true, writable: true, value: answer })
  try {
    return call()
  } finally {
    if (own) Object.defineProperty(bluetooth, 'requestDevice', own)
    else delete (bluetooth as { requestDevice?: unknown }).requestDevice
  }
}

function askForMac(deviceName: string) {
  if (typeof window === 'undefined' || typeof window.prompt !== 'function') return null
  const typed = window.prompt(`${deviceName || 'This cube'} did not broadcast its Bluetooth address, which its encryption needs. Enter it once (acubemy and the vendor app show it); it is remembered for this cube.`, '')
  return typed?.trim() ? normalizeCubeMac(typed) : null
}

export function supportsWebBluetooth() {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator
}

export async function connectWebCube(
  onEvent: (event: SmartCubeEvent) => void | Promise<void>,
  onStatus: (status: string) => void,
  options: { manualMac?: string; requestInitialState?: boolean; anyDevice?: boolean; device?: BluetoothDevice } = {}
): Promise<ConnectedCube> {
  if (!supportsWebBluetooth()) throw new Error('This browser cannot connect to a cube. Use Chrome or Edge on a computer or an Android phone.')
  const manualMac = options.manualMac?.trim() ? normalizeCubeMac(options.manualMac) : undefined
  const { connectSmartCube } = await loadSmartCubeApi()
  let selectedDeviceName = ''
  let usedRemembered = false
  let connection: SmartCubeConnection
  let device: BluetoothDevice | undefined
  try {
    connection = await withDevice(options.device, (picked) => { device = picked }, () => connectSmartCube({
      onStatus,
      deviceSelection: options.anyDevice ? 'any' : 'filtered',
      enableAddressSearch: !manualMac,
      macAddressProvider: async (device, isFallbackCall) => {
        selectedDeviceName = device.name ?? ''
        if (manualMac) {
          onStatus(`Using the MAC address you entered, ${manualMac}, for ${selectedDeviceName || 'the selected device'}`)
          return manualMac
        }
        const remembered = rememberedMac(selectedDeviceName)
        if (remembered) {
          usedRemembered = true
          return remembered
        }
        if (isFallbackCall) return options.device ? null : askForMac(selectedDeviceName)
        return probeGanMacFromName(device, onStatus)
      }
    }))
  } catch (error) {
    if (usedRemembered && !options.device) forgetMac(selectedDeviceName)
    throw describeConnectionFailure(error, selectedDeviceName)
  }
  try { if (device?.name) localStorage.setItem(LAST_CUBE, device.name) } catch { /* the cube is asked for again next time */ }
  rememberMac(connection.deviceName || selectedDeviceName, connection.deviceMAC)
  const subscription = connection.events$.subscribe((event) => void onEvent(event))

  if (options.requestInitialState !== false) {
    if (connection.capabilities.facelets) await connection.sendCommand({ type: 'REQUEST_FACELETS' })
    if (connection.capabilities.battery) await connection.sendCommand({ type: 'REQUEST_BATTERY' })
    if (connection.capabilities.hardware) await connection.sendCommand({ type: 'REQUEST_HARDWARE' })
  }

  return {
    name: connection.deviceName,
    mac: connection.deviceMAC,
    protocol: connection.protocol.name,
    capabilities: connection.capabilities,
    device,
    async requestFacelets() {
      if (connection.capabilities.facelets) await connection.sendCommand({ type: 'REQUEST_FACELETS' })
    },
    async resetToSolved() {
      if (!connection.capabilities.reset) return false
      await connection.sendCommand({ type: 'REQUEST_RESET' })
      return true
    },
    async disconnect() {
      subscription.unsubscribe()
      await connection.disconnect()
    }
  }
}
