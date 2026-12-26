import { browserPlatform } from './browser'
import { isHandoverPage, requestHandover, waitForRequest } from './handover'
import { createSync, type Collection, type Json, type Status, type Sync } from './index'

type Records = Record<string, Array<[string, Json]>>
type Saved = { format: 'personal-records'; app: string; savedAt: string; records: Records }
type Action = { label: string; main?: boolean; href?: string; run?: () => void }

const HOME = 'https://personal.ham-san.net'
const STYLE = `
.ps{box-sizing:border-box;min-height:100dvh;display:grid;place-content:center;justify-items:start;gap:16px;margin:0;padding:24px;width:min(100%,32rem);margin-inline:auto;font:17px/1.5 system-ui,sans-serif;color:light-dark(#101114,#f5f6f8)}
.ps h1{margin:0;font-weight:750;font-size:clamp(30px,8vw,42px);line-height:1.08;letter-spacing:-.02em;text-wrap:balance}.ps p{margin:0}
.ps div{display:flex;flex-wrap:wrap;gap:10px}
.ps button,.ps a{font:inherit;font-weight:650;min-height:48px;padding:10px 18px;border-radius:10px;border:2px solid currentColor;background:none;color:inherit;cursor:pointer;text-decoration:none}
.ps .main{background:light-dark(#101114,#f5f6f8);color:light-dark(#fff,#101114);border-color:transparent}
.ps :focus-visible{outline:3px solid currentColor;outline-offset:3px}.ps button:disabled{opacity:.5;cursor:not-allowed}`

function show(title: string, text: string, actions: Action[] = []) {
  const page = document.createElement('main')
  page.className = 'ps'
  const style = document.createElement('style')
  style.textContent = STYLE
  const heading = document.createElement('h1')
  heading.textContent = title
  const body = document.createElement('p')
  body.textContent = text
  const state = document.createElement('p')
  state.setAttribute('role', 'status')
  const row = document.createElement('div')
  for (const { label, main, href, run } of actions) {
    const control = document.createElement(href ? 'a' : 'button')
    control.textContent = label
    if (main) control.className = 'main'
    if (href) (control as HTMLAnchorElement).href = href
    if (run) control.addEventListener('click', run)
    row.append(control)
  }
  page.append(style, heading, ...(text ? [body] : []), state, ...(actions.length ? [row] : []))
  document.documentElement.style.colorScheme ||= 'light dark'
  document.body.querySelector('.ps')?.remove()
  document.body.prepend(page)
  return {
    say(message: string, busy = false) {
      state.textContent = message
      for (const button of row.querySelectorAll('button')) button.disabled = busy
    },
    close: () => page.remove()
  }
}

const count = (value: number) => value.toLocaleString('en-US')

/** One short sentence about the sync, for any app that has no wording of its own. */
export function describeSync({ phase, done, total, waiting, lastSynced, message }: Status, now = Date.now()) {
  const unsent = waiting ? `, ${count(waiting)} not sent yet` : ''
  if (phase === 'sending' || phase === 'receiving') return `${phase === 'sending' ? 'Sending' : 'Receiving'}${total ? ` ${count(done)} of ${count(total)}` : ''}`
  if (phase === 'checking') return 'Comparing with your account'
  if (phase === 'offline') return `Not connected${unsent}`
  if (phase === 'signed-out') return `Signed out${unsent}`
  if (phase === 'full' || phase === 'failed') return message ?? 'The last sync did not finish'
  if (lastSynced === undefined) return 'Not synced yet'
  const minutes = Math.floor((now - lastSynced) / 60_000)
  const when = minutes < 1 ? 'just now' : minutes < 60 ? `${minutes} min ago` : new Date(lastSynced).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
  return `Synced ${when}${unsent}`
}

async function readAll(app: string, collections: Record<string, Collection>): Promise<Saved> {
  const records: Records = {}
  for (const [name, collection] of Object.entries(collections)) {
    if (collection.entries) records[name] = await collection.entries()
    else {
      records[name] = []
      for (const id of await collection.ids()) records[name].push([id, await collection.read(id)])
    }
  }
  return { format: 'personal-records', app, savedAt: new Date().toISOString(), records }
}

function download(saved: Saved) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(saved)], { type: 'application/json' }))
  link.download = `${saved.app}-${saved.savedAt.slice(0, 10)}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}

const reasonOf = (error: unknown) => (error instanceof Error ? error.message : 'That did not work')

type AccountApp = {
  app: string
  name: string
  publicUrl: string
  home: string
  collections: Record<string, Collection>
  /** Set while the published public copy has no page that sends its progress. */
  publicCannotSend?: boolean
}

async function addSaved(sync: Sync, app: string, data: Json) {
  const saved = data as Saved | null
  if (saved?.format !== 'personal-records' || saved.app !== app) throw new Error('That file belongs to another app')
  for (const [name, entries] of Object.entries(saved.records)) await sync.adopt(name, entries)
  await sync.syncNow()
  return isSent(sync)
}

/** `syncNow` also ends when there is no connection. */
export function isSent(sync: Sync) {
  const { phase, waiting, refused } = sync.getStatus()
  return phase === 'idle' && waiting === 0 && refused === 0
}

function showBring({ app, name, publicUrl, home, publicCannotSend }: AccountApp, sync: Sync) {
  if (publicCannotSend) {
    show(`Your own ${name}`, `Nothing is saved in your account yet. What you do here from now on is on every device where you sign in. Progress from the public copy cannot be brought over yet. It stays there and can be added later.`, [{ label: `Open ${name}`, main: true, href: home }])
    return
  }
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'application/json,.json' })
  let sent = false
  const done = () => show('Your progress is here', `${sent ? 'It is on this device and in your account.' : 'It is on this device. It has not reached your account yet and goes there by itself when the app is open and connected.'} The public copy still has everything too.`, [{ label: `Open ${name}`, main: true, href: home }])
  const save = async (data: Json) => {
    page.say('Saving your progress', true)
    sent = await addSaved(sync, app, data)
  }
  const fail = (error: unknown) => page.say(reasonOf(error))
  const page = show('Bring your progress', `Your progress so far is in the public copy of ${name}, in this browser. It opens in a new window, saves a backup file and sends everything here. Nothing is deleted there.`, [
    { label: 'Open the public copy', main: true, run: () => { requestHandover(app, publicUrl, save).then(done, fail); page.say('Waiting for the other window. If it shows the app instead of a question, close it and press the button again', true) } },
    { label: 'Use a backup file', run: () => input.click() },
    { label: 'Open without it', href: home }
  ])
  input.onchange = () => { void input.files?.[0]?.text().then((text) => save(JSON.parse(text) as Json)).then(done, fail) }
}

async function firstDownload(name: string, sync: Sync) {
  await new Promise<void>((resolve) => {
    const waiting = new AbortController()
    const page = show(`Getting your ${name} progress`, '', [{ label: 'Open without waiting', run: () => finish() }])
    const report = () => {
      const status = sync.getStatus()
      page.say(status.phase === 'idle' ? 'Connecting to your account' : status.phase === 'offline' ? 'Not connected. It tries again by itself' : describeSync(status))
    }
    const stop = sync.subscribe(report)
    const finish = () => {
      waiting.abort()
      stop()
      page.close()
      resolve()
    }
    report()
    void sync.firstSync(waiting.signal).then((isHere) => { if (isHere) finish() })
  })
}

/** Everything an app needs for its signed-in copy. `open` answers true when the app itself must not start. */
export function createAccount(options: AccountApp) {
  const { app, name, collections } = options
  const sync = createSync({ collections, platform: browserPlatform(app), backup: async () => download(await readAll(app, collections)) })
  return {
    sync,
    async open() {
      await sync.open(() => firstDownload(name, sync))
      if (new URLSearchParams(window.location.search).has('bring')) {
        showBring(options, sync)
        return true
      }
      sync.start()
      return false
    }
  }
}

/** The public copy's side. Answers true when the page was opened to send its progress. */
export async function openHandover(app: string, collections: Record<string, Collection>, receivers = [HOME]) {
  if (!isHandoverPage()) return false
  show('One moment', 'Connecting to the window that opened this page')
  const request = await waitForRequest(app, receivers)
  if (!request) {
    show('Nothing to send', 'This page only works when your own copy of the app opens it.', [{ label: 'Open the app', main: true, href: window.location.pathname }])
    return true
  }
  const page = show('Send your progress?', `All progress and settings in this browser are copied to ${new URL(request.origin).host}. A backup file is saved first.`, [{
    label: 'Save a backup and send', main: true, run: () => {
      page.say('Sending', true)
      readAll(app, collections).then((saved) => {
        download(saved)
        return request.send(saved)
      }).then(() => show('Sent', 'You can close this window. Everything is still here as well.'), (error: unknown) => page.say(reasonOf(error)))
    }
  }])
  return true
}
