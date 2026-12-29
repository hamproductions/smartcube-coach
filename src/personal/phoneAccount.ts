import { browserPlatform, indexedDbStore } from '../personal-sync/browser'
import { createSync, type Collection, type Json } from '../personal-sync'
import { openAtOnce, readAll, showNote } from '../personal-sync/pages'

/** What the phone app does for the account, set by `phone/src/main.ts` before the app starts. */
export type PhoneHost = {
  deviceName: string
  /** Opens a page in the phone's own browser, outside the app. */
  openBrowser(address: string): void
  /** Every address the app is opened with, the one it was started with included. */
  onOpened(listener: (address: string) => void): void
  /** Past the web view, which may not talk to the account. Rejects when the account cannot be reached. */
  post(address: string, body: Json, token?: string): Promise<{ status: number; body: Json }>
  /** A page inside an app has no downloads, so the phone asks where the file should go. */
  save?(name: string, text: string, type: string): Promise<unknown>
}

declare global {
  var cubeCoachPhone: PhoneHost | undefined
}

/** Registered with the account service. A code sent to it is worth nothing without the secret kept here. */
export const PHONE_ADDRESS = 'smartcube-coach://auth'
const FAILED = 'Could not connect to your account. Press Connect to try again.'

/** `trying` from the moment the answer is there until its outcome is known. */
type Asked = { state: string; verifier: string; trying?: true }

const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)))

type PhoneApp = {
  app: string
  server: string
  phone: PhoneHost
  collections: Record<string, Collection>
  onApplied?: (collection: string, ids: string[]) => void
  isInUse?: () => boolean
  reload?: () => void
}

/**
 * The same sync as on the website, for the phone app. Signing in happens in the phone's browser, which
 * then opens the app again. Nothing is asked of the account before the owner has connected.
 */
export function createPhoneAccount({ app, server, phone, collections, onApplied, isInUse, reload = () => window.location.reload() }: PhoneApp) {
  const flag = `personal-sync:${app}`
  const asking = `${flag}:asked`
  const answered = `${flag}:answered`
  const store = indexedDbStore(flag)
  let token: string | undefined
  let isNew = false
  let problem: string | undefined
  const watchers = new Set<() => void>()
  const say = (next?: string) => {
    problem = next
    for (const watcher of watchers) watcher()
    if (next) showNote(next)
  }

  const readAsked = () => JSON.parse(localStorage.getItem(asking) ?? 'null') as Asked | null
  const isConnected = () => localStorage.getItem(flag) === 'on'
  /** What the device records while it is signed out is still noted, so that the next sign-in sends it. */
  const wasConnected = () => localStorage.getItem(flag) === 'left'

  const sync = createSync({
    collections,
    onApplied,
    platform: { ...browserPlatform(app), send: async (action, body) => {
      token ??= await store.get<string>('meta', 'token')
      return phone.post(`${server}/api/personal/sync/${app}/${action}`, body, token)
    } },
    backup: () => readAll(app, collections)
      .then((saved) => indexedDbStore(`personal-before:${app}`).write([{ table: 'meta', key: saved.savedAt, value: saved as unknown as Json }]))
      .catch(() => undefined)
  })

  async function connect() {
    say()
    const asked: Asked = { state: random(), verifier: random() }
    const challenge = encode(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(asked.verifier))))
    try {
      localStorage.setItem(asking, JSON.stringify(asked))
    } catch {
      say('The sign-in could not start. Free some space on this device, then press Connect again.')
      return
    }
    phone.openBrowser(`${server}/auth/app?${new URLSearchParams({ app, redirect_uri: PHONE_ADDRESS, code_challenge: challenge, state: asked.state, device_name: phone.deviceName })}`)
  }

  /** The browser came back. Answers true when the app is connected now. */
  async function finish(address: string) {
    if (!address.startsWith(`${PHONE_ADDRESS}?`)) return false
    const asked = readAsked()
    const answer = new URL(address).searchParams
    const state = answer.get('state')
    // The phone hands over the same address more than once, also after the page was loaded again.
    if (!asked || !state || localStorage.getItem(answered) === state) return false
    if (asked.state !== state) {
      say('That was an older sign-in. Press Connect to start again.')
      return false
    }
    localStorage.setItem(answered, state)
    localStorage.setItem(asking, JSON.stringify({ ...asked, trying: true }))
    const isDone = await exchange(answer, asked.verifier)
    if (readAsked()?.state === state) localStorage.removeItem(asking)
    return isDone
  }

  async function exchange(answer: URLSearchParams, verifier: string) {
    const code = answer.get('code')
    const reply = code ? await phone.post(`${server}/auth/token`, { code, code_verifier: verifier }).catch(() => undefined) : { status: 400, body: null }
    const given = reply?.status === 200 ? (reply.body as { token?: string } | null)?.token : undefined
    if (!given) {
      say(reply ? FAILED : 'Your account cannot be reached. Check your connection, then press Connect again.')
      return false
    }
    isNew = true
    try {
      await store.write([{ table: 'meta', key: 'token', value: given }, { table: 'meta', key: 'compare', value: true }])
      localStorage.setItem(flag, 'on')
    } catch {
      isNew = false
      say('The sign-in could not be saved on this device. Free some space, then press Connect again.')
    }
    return isNew
  }

  return {
    sync,
    isConnected,
    connect,
    /** Why the last sign-in did not come through. */
    problem: () => problem,
    onProblem: (watcher: () => void) => {
      watchers.add(watcher)
      return () => { watchers.delete(watcher) }
    },
    /** Runs before the app reads its data. It never leaves the app, so the answer is always false. */
    async open(follow: () => unknown = () => undefined) {
      phone.onOpened((address) => { void finish(address).then((isDone) => { if (isDone) reload() }).catch(() => say(FAILED)) })
      if (readAsked()?.trying) {
        localStorage.removeItem(asking)
        if (!isConnected()) say(FAILED)
      }
      if (wasConnected()) follow()
      if (!isConnected()) return false
      // An answer to the old token may still be on its way when a new one is there.
      sync.subscribe(() => { if (!isNew && sync.getStatus().phase === 'signed-out') localStorage.setItem(flag, 'left') })
      await openAtOnce(sync, () => {
        follow()
        sync.start()
      }, isInUse)
      return false
    }
  }
}
