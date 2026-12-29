import { App } from '@capacitor/app'
import { Capacitor, CapacitorHttp } from '@capacitor/core'
import type { PhoneHost } from '../../src/personal/phoneAccount'
import { handOver } from './shell'

function deviceName({ userAgent, maxTouchPoints } = navigator) {
  if (/iPhone/.test(userAgent)) return 'iPhone'
  if (/iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'iPad'
  return /Android [\d.]+; ([^;)]+?)(?: Build\/[^;)]*)?[;)]/.exec(userAgent)?.[1] ?? 'Phone'
}

export const host: PhoneHost = {
  deviceName: deviceName(),
  // Both phones hand an address outside the app to their own browser and stay where they are.
  openBrowser: (address) => window.location.assign(address),
  onOpened(listener) {
    void App.addListener('appUrlOpen', ({ url }) => listener(url))
    void App.getLaunchUrl().then((launch) => { if (launch?.url) listener(launch.url) })
  },
  async post(url, data, token) {
    const { status, data: body } = await CapacitorHttp.post({
      // The iPhone uses the first of the two limits for the whole answer.
      url, data: JSON.stringify(data), responseType: 'json', connectTimeout: 60_000, readTimeout: 60_000,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }
    })
    return { status, body: typeof body === 'object' ? body : null }
  },
  ...(Capacitor.isPluginAvailable('HandOver') && { save: (name, text, type) => handOver.save({ name, text, type }) })
}
