export type PhoneFile = { path: string; sha256: string }
/** What `pack.ts` writes beside the pages on the website. `shell` is the oldest shell they can run in. */
export type PhoneVersion = { version: string; shell: number; files: PhoneFile[] }

/** `updates/`: keeps the versions on the phone, checks every file and decides at the start which version is shown. */
export type Shell = {
  status(): Promise<{ shell: number; build: string; version: string; next: string; failed: string[] }>
  prepare(options: { version: string; files: PhoneFile[] }): Promise<{ missing: string[] }>
  write(options: { version: string; path: string; sha256: string; data: string }): Promise<void>
  works(): Promise<void>
  restart(): Promise<void>
}

export type Busy = 'solve' | 'drill' | undefined

const LOOK_AGAIN_MS = 10 * 60_000
/** Away for this long, coming back is a new start. Not with a solve or a drill open: then the app has to be started anew. */
const NEW_START_MS = 30 * 60_000
/** A page that breaks while it is being drawn does it within this time. */
const SETTLED_MS = 1500

const pause = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms) })

async function bytes(address: string) {
  const answer = await fetch(address, { cache: 'no-store' })
  if (!answer.ok) throw new Error(`${address} answered ${answer.status}`)
  return answer.blob()
}

const base64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result).replace(/^[^,]*,/, ''))
  reader.onerror = () => reject(reader.error)
  reader.readAsDataURL(blob)
})

/** The version on the website, or nothing when the phone has it, cannot run it, or it did not start before. */
async function newVersion(on: Shell, site: string): Promise<PhoneVersion | undefined> {
  const own = await on.status()
  const latest = await (await fetch(`${site}latest.json`, { cache: 'no-store' })).json() as PhoneVersion
  if (latest.shell > own.shell || own.failed.includes(latest.version) || own.next === latest.version) return undefined
  const running = own.version || await fetch('./version.json').then((answer) => answer.json()).then(({ version }: PhoneVersion) => version, () => '')
  return latest.version === running && !own.next ? undefined : latest
}

/** Brings the newest version onto the phone. Files that did not change come from the pages that are running. */
export async function download(on: Shell, site: string, busy: () => Busy): Promise<'nothing new' | 'ready'> {
  const latest = await newVersion(on, site)
  if (!latest) return 'nothing new'
  const { missing } = await on.prepare(latest)
  for (const file of latest.files.filter(({ path }) => missing.includes(path))) {
    while (busy()) await pause(1000)
    const put = async (address: string) => on.write({ version: latest.version, ...file, data: await base64(await bytes(address)) })
    await put(`./${file.path}`).catch(() => put(`${site}${file.sha256}`))
  }
  const left = await on.prepare(latest)
  if (left.missing.length) throw new Error(`${left.missing.length} files are missing`)
  return 'ready'
}

const isShown = () => Boolean(document.querySelector('nav[aria-label="Primary"]') && document.querySelector('main h1') && !document.querySelector('[data-broken]'))

/** Tells the shell that these pages work: the first page is there, stays there, and the database answers. Without this the shell goes back to the version before. */
export async function confirm(on: Shell, readDatabase: () => Promise<unknown>) {
  await readDatabase()
  for (let since = Date.now(); Date.now() - since < SETTLED_MS; await pause(50)) if (!isShown()) since = Date.now()
  await on.works()
}

/** Looks for a new version now and whenever the app comes to the front, and starts it when somebody comes back after a long time. */
export function follow(on: Shell, site: string, busy: () => Busy) {
  let lookedAt = Number.NEGATIVE_INFINITY
  let hiddenAt: number | undefined
  let isLooking = false
  const look = async () => {
    if (isLooking || Date.now() - lookedAt < LOOK_AGAIN_MS) return
    isLooking = true
    try {
      await download(on, site, busy)
      lookedAt = Date.now()
    } catch {
      // Without a network, or with half a download, the next look goes on where this one stopped.
    }
    isLooking = false
  }
  const change = async () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt ??= Date.now()
      return
    }
    const away = hiddenAt === undefined ? 0 : Date.now() - hiddenAt
    hiddenAt = undefined
    if (away >= NEW_START_MS && !busy() && (await on.status()).next && !busy()) return on.restart()
    await look()
  }
  const changed = () => void change().catch(() => undefined)
  document.addEventListener('visibilitychange', changed)
  window.addEventListener('online', changed)
  void look()
  return () => {
    document.removeEventListener('visibilitychange', changed)
    window.removeEventListener('online', changed)
  }
}
