import { browserPlatform, indexedDbStore } from './browser'
import { createSync, type Collection, type Json } from './index'
import { openAtOnce, readAll } from './pages'

const SERVER = 'https://personal.ham-san.net'
const LEFT = 'personal-connect'
type Left = { app: string; state: string; verifier: string; back: string }

const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)))

type DirectApp = {
  app: string
  /** The registered address of the public page. The one-time code only ever goes there. */
  publicUrl: string
  collections: Record<string, Collection>
  onApplied?: (collection: string, ids: string[]) => void
  server?: string
}

/**
 * Sync for an app on its own public address. A visitor notices nothing: without a connection no request is made and no database is opened.
 * The owner's start page opens the app with `?sync`. The first time the app gets its own token for this browser and comes back, without a question.
 */
export function createDirect({ app, publicUrl, collections, onApplied, server = SERVER }: DirectApp) {
  const flag = `personal-sync:${app}`
  const store = indexedDbStore(flag)
  let token: string | undefined

  const isConnected = () => {
    try { return localStorage.getItem(flag) === 'on' } catch { return false }
  }
  const setConnected = (isOn: boolean) => {
    try { if (isOn) localStorage.setItem(flag, 'on'); else localStorage.removeItem(flag) } catch { /* Without storage there is nothing to sync either. */ }
  }

  const sync = createSync({
    collections,
    onApplied,
    platform: browserPlatform(app, () => token, server),
    backup: () => readAll(app, collections)
      .then((saved) => indexedDbStore(`personal-before:${app}`).write([{ table: 'meta', key: saved.savedAt, value: saved as unknown as Json }]))
      .catch(() => undefined)
  })

  async function connect(leave: (address: string) => void = (address) => window.location.assign(address)) {
    const left: Left = { app, state: random(), verifier: random(), back: window.location.pathname + window.location.search + window.location.hash }
    const challenge = encode(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(left.verifier))))
    sessionStorage.setItem(LEFT, JSON.stringify(left))
    leave(`${server}/auth/app?${new URLSearchParams({ app, redirect_uri: publicUrl, code_challenge: challenge, state: left.state })}`)
  }

  async function finish(answer: URLSearchParams) {
    const left = JSON.parse(sessionStorage.getItem(LEFT) ?? 'null') as Left | null
    sessionStorage.removeItem(LEFT)
    const isMine = left?.app === app && left.state === answer.get('state')
    window.history.replaceState(null, '', isMine ? left.back : window.location.pathname)
    if (!isMine) return
    const response = await fetch(`${server}/auth/token`, {
      method: 'POST', credentials: 'omit', signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ code: answer.get('code'), code_verifier: left.verifier })
    })
    if (!response.ok) return
    token = ((await response.json()) as { token: string }).token
    await store.write([{ table: 'meta', key: 'token', value: token }])
    setConnected(true)
  }

  return {
    sync,
    isConnected,
    connect,
    /** Runs before the app reads its data. Answers true when the browser is leaving to connect, so the app need not start. */
    async open(start: () => unknown = () => sync.start()) {
      const address = new URL(window.location.href)
      const answer = new URLSearchParams(address.hash.slice(1))
      if (answer.has('code') && answer.has('state')) await finish(answer).catch(() => undefined)
      else if (address.searchParams.has('sync')) {
        address.searchParams.delete('sync')
        window.history.replaceState(null, '', address.pathname + address.search + address.hash)
        if (!isConnected()) return connect((next) => window.location.replace(next)).then(() => true, () => false)
      }
      if (!isConnected()) return false
      token ??= await store.get<string>('meta', 'token').catch(() => undefined)
      if (!token) {
        setConnected(false)
        return false
      }
      sync.subscribe(() => { if (sync.getStatus().phase === 'signed-out') setConnected(false) })
      await openAtOnce(sync, start)
      return false
    }
  }
}

export type Direct = ReturnType<typeof createDirect>
