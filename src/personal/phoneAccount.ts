import { browserPlatform, indexedDbStore } from '../personal-sync/browser'
import { createSync, type Collection, type Json } from '../personal-sync'
import { openAtOnce, readAll } from '../personal-sync/pages'

/** What the phone app does for the account, set by `phone/src/main.ts` before the app starts. */
export type PhoneHost = {
  deviceName: string
  /** Opens a page in the phone's own browser, outside the app. */
  openBrowser(address: string): void
  /** Every address the app is opened with, the one it was started with included. */
  onOpened(listener: (address: string) => void): void
  /** Past the web view, which may not talk to the account. Rejects when the account cannot be reached. */
  post(address: string, body: Json, token?: string): Promise<{ status: number; body: Json }>
}

declare global {
  var cubeCoachPhone: PhoneHost | undefined
}

/** Registered with the account service. A code sent to it is worth nothing without the secret kept here. */
export const PHONE_ADDRESS = 'smartcube-coach://auth'
const ANSWER_WITHIN = 10 * 60_000

type Asked = { state: string; verifier: string; at: number }

const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)))

type PhoneApp = {
  app: string
  server: string
  phone: PhoneHost
  collections: Record<string, Collection>
  onApplied?: (collection: string, ids: string[]) => void
  reload?: () => void
}

/**
 * The same sync as on the website, for the phone app. Signing in happens in the phone's browser, which
 * then opens the app again. Nothing is asked of the account before the owner has connected.
 */
export function createPhoneAccount({ app, server, phone, collections, onApplied, reload = () => window.location.reload() }: PhoneApp) {
  const flag = `personal-sync:${app}`
  const asking = `${flag}:asked`
  const store = indexedDbStore(flag)
  let token: string | undefined
  let problem: string | undefined
  const watchers = new Set<() => void>()
  const say = (next?: string) => {
    problem = next
    for (const watcher of watchers) watcher()
  }

  const isConnected = () => localStorage.getItem(flag) === 'on'

  const sync = createSync({
    collections,
    onApplied,
    platform: { ...browserPlatform(app), send: (action, body) => phone.post(`${server}/api/personal/sync/${app}/${action}`, body, token) },
    backup: () => readAll(app, collections)
      .then((saved) => indexedDbStore(`personal-before:${app}`).write([{ table: 'meta', key: saved.savedAt, value: saved as unknown as Json }]))
      .catch(() => undefined)
  })

  async function connect() {
    say()
    const asked: Asked = { state: random(), verifier: random(), at: Date.now() }
    const challenge = encode(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(asked.verifier))))
    localStorage.setItem(asking, JSON.stringify(asked))
    phone.openBrowser(`${server}/auth/app?${new URLSearchParams({ app, redirect_uri: PHONE_ADDRESS, code_challenge: challenge, state: asked.state, device_name: phone.deviceName })}`)
  }

  /** The browser came back. Answers true when the app is connected now. */
  async function finish(address: string) {
    if (!address.startsWith(`${PHONE_ADDRESS}?`)) return false
    const asked = JSON.parse(localStorage.getItem(asking) ?? 'null') as Asked | null
    const answer = new URL(address).searchParams
    if (!asked || asked.state !== answer.get('state') || Date.now() - asked.at > ANSWER_WITHIN) return false
    localStorage.removeItem(asking)
    const code = answer.get('code')
    const reply = code ? await phone.post(`${server}/auth/token`, { code, code_verifier: asked.verifier }).catch(() => undefined) : { status: 400, body: null }
    if (reply?.status !== 200) {
      say(reply ? 'That did not work. Press Connect to try again.' : 'Your account cannot be reached. Go online, then press Connect again.')
      return false
    }
    await store.write([{ table: 'meta', key: 'token', value: (reply.body as { token: string }).token }])
    localStorage.setItem(flag, 'on')
    return true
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
    async open(start: () => unknown = () => sync.start()) {
      phone.onOpened((address) => { void finish(address).then((isNew) => { if (isNew) reload() }).catch(() => undefined) })
      if (!isConnected()) return false
      token = await store.get<string>('meta', 'token').catch(() => undefined)
      if (!token) {
        localStorage.removeItem(flag)
        return false
      }
      sync.subscribe(() => { if (sync.getStatus().phase === 'signed-out') localStorage.removeItem(flag) })
      await openAtOnce(sync, start)
      return false
    }
  }
}
