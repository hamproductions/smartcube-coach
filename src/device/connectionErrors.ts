import { cubeMacCandidatesFromName } from './mac'

export function describeConnectionFailure(error: unknown, deviceName: string): Error {
  const message = error instanceof Error ? error.message : String(error)
  const name = error instanceof Error ? error.name : ''
  const selected = deviceName.trim() || 'unnamed device'

  if (name === 'NotFoundError' && /user cancel|chooser/i.test(message)) {
    return new Error('No cube was chosen. Press Connect cube again and pick your cube from the list.')
  }
  if (name === 'NotFoundError') {
    return new Error('Your cube was not in the list. Tick "Show all devices", then choose your cube.')
  }
  if (name === 'SecurityError' || /permission/i.test(message)) {
    return new Error('The browser blocked Bluetooth. Open the app in Chrome at the address that starts with https://, then allow Bluetooth for this site.')
  }
  if (name === 'NetworkError' || /gatt/i.test(message)) {
    return new Error(`Lost the connection to ${selected} while setting it up. Turn a side to wake it, then press Connect cube again.`)
  }
  if (message === 'Unable to determine QiYi cube MAC address') {
    const candidates = cubeMacCandidatesFromName(deviceName)
    const hint = candidates.length
      ? `Try ${candidates.join(' or ')} in the cube MAC field, then connect again.`
      : "Enter the MAC address shown in the cube maker's app, then connect again."
    return new Error(`Could not find the MAC address of your QiYi cube (${selected}). ${hint}`)
  }
  if (/timed out/i.test(message)) {
    return new Error(`${selected} is connected but sends no data. Turn a side to wake it, then press Connect cube again. If that does not help, check the MAC address you entered.`)
  }

  return error instanceof Error ? error : new Error(message)
}
