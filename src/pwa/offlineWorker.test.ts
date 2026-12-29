import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const source = readFileSync('public/sw.js', 'utf8').replace('BUILD_ASSETS = []', "BUILD_ASSETS = ['assets/page.js', 'assets/other.js']")

/** Installs the worker on a connection that fails for the given files. */
async function install(broken: string[]) {
  const stored = new Map<string, unknown>()
  const load = async (path: string) => broken.includes(path) ? new Response('', { status: 503 }) : new Response('<script src="/assets/page.js"></script>')
  const cache = {
    put: async (path: string, response: unknown) => { stored.set(path, response) },
    match: async (path: string) => stored.get(path),
    add: async (path: string) => {
      const response = await load(path)
      if (!response.ok) throw new TypeError('Request failed')
      stored.set(path, response)
    }
  }
  const handlers: Record<string, (event: { waitUntil: (done: Promise<unknown>) => void }) => void> = {}
  const self = { location: new URL('https://cube.test/sw.js'), registration: { scope: 'https://cube.test/' }, addEventListener: (name: string, handler: typeof handlers[string]) => { handlers[name] = handler } }
  new Function('self', 'caches', 'fetch', source)(self, { open: async () => cache }, load)
  let done: Promise<unknown> = Promise.resolve()
  handlers.install({ waitUntil: (promise) => { done = promise } })
  await done
  return stored
}

it('is ready offline only with every file of the build', async () => {
  expect([...(await install([])).keys()]).toEqual(expect.arrayContaining(['/index.html', '/assets/page.js', '/assets/other.js']))
  await expect(install(['/assets/other.js'])).rejects.toThrow()
  await expect(install(['/assets/page.js'])).rejects.toThrow()
  await expect(install(['/index.html'])).rejects.toThrow()
})

it('does not give up an update for a missing icon', async () => {
  expect((await install(['/icon-192.png'])).has('/assets/other.js')).toBe(true)
})
