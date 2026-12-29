import { createHash } from 'node:crypto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { confirm, download, follow, type Busy, type PhoneVersion, type Shell } from './updates'

const SITE = 'https://site.test/phone/'
const hash = (text: string) => createHash('sha256').update(text).digest('hex')
const pages = (files: Record<string, string>): PhoneVersion => ({ version: hash(JSON.stringify(files)).slice(0, 12), shell: 1, files: Object.entries(files).map(([path, text]) => ({ path, sha256: hash(text) })) })

const old = { 'index.html': '<old>', 'assets/same.js': 'same', 'assets/a.js': 'a' }
const fresh = { 'index.html': '<new>', 'assets/same.js': 'same', 'assets/b.js': 'b', 'assets/c.js': 'c' }

/** Keeps files as the phone does: nothing with a wrong checksum gets in, and a version counts once all its files are there. */
function phone(own = 1) {
  const kept = new Map<string, string>()
  const state = { shell: own, build: '1', version: '', next: '', failed: [] as string[] }
  const shell = {
    status: vi.fn(async () => ({ ...state })),
    prepare: vi.fn(async ({ version, files }: Pick<PhoneVersion, 'version' | 'files'>) => {
      const missing = files.filter(({ path, sha256 }) => hash(kept.get(`${version}/${path}`) ?? '') !== sha256).map(({ path }) => path)
      if (!missing.length) state.next = version
      return { missing }
    }),
    write: vi.fn(async ({ version, path, sha256, data }: Parameters<Shell['write']>[0]) => {
      const text = Buffer.from(data, 'base64').toString()
      if (hash(text) !== sha256) throw new Error('checksum')
      kept.set(`${version}/${path}`, text)
    }),
    works: vi.fn(async () => undefined),
    restart: vi.fn(async () => undefined)
  } satisfies Shell
  return { shell, state, kept }
}

let site: Map<string, string>
let asked: string[]
const publish = (files: Record<string, string>, more: Partial<PhoneVersion> = {}) => {
  const version = { ...pages(files), ...more }
  site = new Map([['latest.json', JSON.stringify(version)], ...Object.values(files).map((text) => [hash(text), text] as const)])
  return version
}

beforeEach(() => {
  asked = []
  const running = new Map([...Object.entries(old), ['version.json', JSON.stringify({ version: pages(old).version })]])
  vi.stubGlobal('fetch', async (address: string) => {
    asked.push(address)
    const text = address.startsWith(SITE) ? site.get(address.slice(SITE.length)) : running.get(address.slice(2))
    const answer = new Response(text ?? 'not found', { status: text === undefined ? 404 : 200 })
    // jsdom's FileReader takes a Blob of its own in every version of Node, and Node's only in some.
    return Object.assign(answer, { blob: async () => new Blob([text ?? '']) })
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const free = (): Busy => undefined
const MINUTE = 60_000

it('does nothing when the website has the pages that are running', async () => {
  publish(old)
  const { shell, state } = phone()
  expect(await download(shell, SITE, free)).toBe('nothing new')
  expect(shell.write).not.toHaveBeenCalled()
  expect(state.next).toBe('')
})

it('brings a new version, and takes what did not change from the pages that are running', async () => {
  const { version } = publish(fresh)
  const { shell, state, kept } = phone()
  expect(await download(shell, SITE, free)).toBe('ready')
  expect(state.next).toBe(version)
  expect(Object.fromEntries([...kept].map(([path, text]) => [path.slice(version.length + 1), text]))).toEqual(fresh)
  expect(asked).not.toContain(SITE + hash('same'))
  expect(await download(shell, SITE, free)).toBe('nothing new')
})

it('goes on where a download stopped, and never offers half a version', async () => {
  publish(fresh)
  const { shell, state } = phone()
  site.delete(hash('c'))
  await expect(download(shell, SITE, free)).rejects.toThrow('404')
  expect(state.next).toBe('')
  publish(fresh)
  asked = []
  expect(await download(shell, SITE, free)).toBe('ready')
  expect(asked.filter((address) => address.startsWith(SITE))).toEqual([`${SITE}latest.json`, SITE + hash('c')])
})

it('refuses a damaged file', async () => {
  publish(fresh)
  site.set(hash('b'), 'something else')
  const { shell, state } = phone()
  await expect(download(shell, SITE, free)).rejects.toThrow('checksum')
  expect(state.next).toBe('')
})

it('leaves a version alone that did not start here, or that needs a newer app', async () => {
  const { version } = publish(fresh)
  const broken = phone()
  broken.state.failed = [version]
  expect(await download(broken.shell, SITE, free)).toBe('nothing new')
  publish(fresh, { shell: 2 })
  expect(await download(phone(1).shell, SITE, free)).toBe('nothing new')
  expect(await download(phone(2).shell, SITE, free)).toBe('ready')
})

it('follows the website back to an older version', async () => {
  const { shell, state } = phone()
  const { version } = publish(fresh)
  await download(shell, SITE, free)
  Object.assign(state, { version, next: '' })
  const before = publish(old).version
  expect(await download(shell, SITE, free)).toBe('ready')
  expect(state.next).toBe(before)
})

it('loads nothing during a solve or a drill', async () => {
  vi.useFakeTimers()
  publish(fresh)
  const { shell } = phone()
  let doing: Busy = 'solve'
  const done = download(shell, SITE, () => doing)
  await vi.advanceTimersByTimeAsync(20_000)
  expect(shell.write).not.toHaveBeenCalled()
  doing = undefined
  await vi.advanceTimersByTimeAsync(2000)
  vi.useRealTimers()
  expect(await done).toBe('ready')
})

it('says that the pages work only when the bar is drawn and the database answers', async () => {
  const { shell } = phone()
  await expect(confirm(shell, async () => { throw new Error('no database') })).rejects.toThrow()
  expect(shell.works).not.toHaveBeenCalled()
  const done = confirm(shell, async () => undefined)
  await new Promise((resolve) => { setTimeout(resolve, 120) })
  expect(shell.works).not.toHaveBeenCalled()
  document.body.innerHTML = '<nav aria-label="Primary"></nav><main><div role="alert" data-broken>stopped</div></main>'
  await new Promise((resolve) => { setTimeout(resolve, 1800) })
  expect(shell.works).not.toHaveBeenCalled()
  document.body.innerHTML = '<nav aria-label="Primary"></nav><main><h1>Solve</h1></main>'
  await done
  expect(shell.works).toHaveBeenCalledOnce()
  document.body.innerHTML = ''
})

it('does not start anew when a solve begins while it asks the shell', async () => {
  vi.useFakeTimers()
  const { shell, state } = phone()
  publish(old)
  let doing: Busy
  const stop = follow(shell, SITE, () => doing)
  await vi.advanceTimersByTimeAsync(10)
  state.next = 'abcdef012345'
  shell.status.mockImplementation(async () => { doing = 'solve'; return { ...state } })
  const seen = vi.spyOn(document, 'visibilityState', 'get')
  seen.mockReturnValue('hidden')
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(31 * MINUTE)
  seen.mockReturnValue('visible')
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(10)
  expect(shell.restart).not.toHaveBeenCalled()
  stop()
  vi.restoreAllMocks()
})

it.each([
  ['after a short break', 5 * MINUTE, undefined, 0],
  ['after half an hour', 31 * MINUTE, undefined, 1],
  ['hours after a drill was left open', 181 * MINUTE, 'drill', 0],
  ['hours after a solve that was not finished', 181 * MINUTE, 'solve', 0]
] as const)('coming back %s starts the new version %s ms later (%s): %s', async (_name, away, doing, restarts) => {
  vi.useFakeTimers()
  const { shell, state } = phone()
  publish(old)
  const stop = follow(shell, SITE, () => doing)
  await vi.advanceTimersByTimeAsync(10)
  state.next = 'abcdef012345'
  const see = async (visibility: string) => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibility as DocumentVisibilityState)
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(10)
  }
  await see('hidden')
  await vi.advanceTimersByTimeAsync(away)
  await see('visible')
  expect(shell.restart).toHaveBeenCalledTimes(restarts)
  stop()
  vi.restoreAllMocks()
})

it('looks again when the app comes to the front or the network is back, at most every ten minutes once it had an answer', async () => {
  vi.useFakeTimers()
  const { shell } = phone()
  site = new Map()
  const stop = follow(shell, SITE, free)
  const looks = () => asked.filter((address) => address.endsWith('latest.json')).length
  await vi.advanceTimersByTimeAsync(10)
  expect(looks()).toBe(1)
  publish(old)
  window.dispatchEvent(new Event('online'))
  await vi.advanceTimersByTimeAsync(10)
  expect(looks()).toBe(2)
  window.dispatchEvent(new Event('online'))
  await vi.advanceTimersByTimeAsync(10)
  expect(looks()).toBe(2)
  await vi.advanceTimersByTimeAsync(10 * MINUTE)
  window.dispatchEvent(new Event('online'))
  await vi.advanceTimersByTimeAsync(10)
  expect(looks()).toBe(3)
  stop()
})
