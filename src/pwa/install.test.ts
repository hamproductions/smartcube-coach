import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const agent = (value: string, touch = 0) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(value)
  Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: touch })
}
const load = async () => {
  vi.resetModules()
  const install = await import('./install')
  install.watchForInstall()
  return install
}
beforeEach(() => agent('Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/158.0.0.0 Safari/537.36'))
afterEach(() => vi.restoreAllMocks())

it('offers the button once the browser allows it, and stops after installing', async () => {
  const { installApp, installWay } = await load()
  expect(installWay()).toBe('other')
  const prompt = vi.fn(() => Promise.resolve())
  window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt, userChoice: Promise.resolve({ outcome: 'accepted' }) }))
  expect(installWay()).toBe('button')
  await installApp()
  expect(prompt).toHaveBeenCalledOnce()
  expect(installWay()).toBe('other')
  window.dispatchEvent(new Event('appinstalled'))
  expect(installWay()).toBe('installed')
})

it('knows the browsers that install from their own menu', async () => {
  const { installWay } = await load()
  agent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15')
  expect(installWay()).toBe('mac-safari')
  agent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15', 5)
  expect(installWay()).toBe('ios')
  agent('Mozilla/5.0 (Linux; Android 14; Pixel 3a XL) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36', 5)
  expect(installWay()).toBe('android')
})
