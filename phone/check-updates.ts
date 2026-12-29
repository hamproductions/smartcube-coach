import { $, serve, type Server } from 'bun'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Tries the updates of the phone app in a running emulator or simulator, with a website of its own on this computer.
 *   VITE_UPDATES=http://localhost:8001/ bun run web && bun check-updates.ts make      before the apps are built
 *   bun check-updates.ts android|ios|mac <app> <the same app with a higher build number>
 * `mac` runs the iPhone's update plugin in a shell without a window on this Mac, for when there is no simulator: `updates/ios/Tests/mac/build.sh`.
 * Every version carries a mark and a script that answers questions from here, also when its pages do not start.
 */
const APP = 'net.hamsan.cubecoach'
const SOLVES = 3978
const here = import.meta.dirname
const site = (mark: string) => join(here, 'build', 'updates', mark)
const versions = { A: 'works', B: 'works', C: 'works', D: 'broken', E: 'works', F: 'broken', G: 'works', H: 'cracked' } as const
type Mark = keyof typeof versions

const probe = (mark: string) => `<script>(async () => {
  let answer
  for (;;) {
    try {
      const reply = await fetch('http://localhost:8000/', { method: 'POST', body: JSON.stringify({ mark: '${mark}', isUp: !!document.querySelector('nav[aria-label="Primary"]'), answer }) })
      answer = undefined
      const { id, run } = await reply.json()
      if (run) try { answer = { id, value: await (0, eval)(run) } } catch (error) { answer = { id, error: String(error) } }
    } catch {}
    await new Promise((done) => setTimeout(done, 150))
  }
})()</script>`

async function make() {
  const www = join(here, 'www')
  const page = readFileSync(join(www, 'index.html'), 'utf8')
  rmSync(join(here, 'build', 'updates'), { recursive: true, force: true })
  for (const [mark, kind] of Object.entries(versions)) {
    const pages = `${site(mark)}-pages`
    cpSync(www, pages, { recursive: true })
    // Broken: nothing starts. Cracked: the bar is there, and the first page falls over while it is drawn.
    const shown = kind === 'works' ? page
      : kind === 'broken' ? page.replace(/<script type="module"[^>]*><\/script>/, '')
        : page.replace('</head>', '<script>Number.prototype.toFixed = () => { throw new Error("cracked") }</script></head>')
    if (kind !== 'works' && shown === page) throw new Error('nothing to break')
    writeFileSync(join(pages, 'index.html'), shown.replace('</head>', () => `${probe(mark)}</head>`))
    for (let i = 0; i < 6; i++) writeFileSync(join(pages, 'assets', `${mark}${i}.js`), `// ${mark}${i}\n`.repeat(9000))
    await $`bun ${join(here, 'pack.ts')} ${site(mark)} ${pages}`
  }
  cpSync(`${site('A')}-pages`, www, { recursive: true })
}

const pause = (ms: number) => new Promise((done) => { setTimeout(done, ms) })
async function until<T>(what: string, ask: () => T | undefined | false | Promise<T | undefined | false>, seconds = 90): Promise<T> {
  const from = Date.now()
  while (Date.now() - from < seconds * 1000) {
    const value = await ask()
    if (value) return value
    await pause(100)
  }
  throw new Error(`${what}: not after ${seconds} seconds. ${JSON.stringify(seen)}, files asked for: ${files.slice(-9)}`)
}

let seen: { mark?: string; isUp?: boolean; at: number } = { at: 0 }
let question: { id: number; run: string } | undefined
const answers = new Map<number, { value?: unknown; error?: string }>()
let asked = 0

const talk = () => serve({
  port: 8000,
  async fetch(request) {
    const { mark, isUp, answer } = JSON.parse(await request.text())
    seen = { mark, isUp, at: Date.now() }
    if (answer) answers.set(answer.id, answer)
    if (answer?.id === question?.id) question = undefined
    return Response.json(question ?? {}, { headers: { 'access-control-allow-origin': '*' } })
  }
})

async function ask<T>(run: string): Promise<T> {
  const id = ++asked
  question = { id, run }
  const { value, error } = await until(`An answer to ${run.slice(0, 60)}`, () => answers.get(id))
  if (error) throw new Error(error)
  return value as T
}

let files: string[] = []
let isBroken = false
let web: Server<undefined> | undefined
/** The website: one version, whole, or with only some of its files, or slow. */
async function publish(mark: Mark, { only = Number.POSITIVE_INFINITY, wait = 0 } = {}) {
  await web?.stop(true)
  files = []
  isBroken = false
  web = serve({
    port: 8001,
    async fetch(request) {
      const name = new URL(request.url).pathname.slice(1)
      const headers = { 'access-control-allow-origin': '*' }
      if (name !== 'latest.json') {
        if (files.length > only) {
          isBroken = true
          return new Response('', { status: 503, headers })
        }
        await pause(wait)
      }
      files.push(name)
      return new Response(Bun.file(join(site(mark), name)), { headers })
    }
  })
  return JSON.parse(readFileSync(join(site(mark), 'latest.json'), 'utf8')).version as string
}

type Phone = {
  install(app: string): Promise<unknown>
  start(): Promise<unknown>
  stop(): Promise<unknown>
  /** Nothing to photograph on the Mac, which also has none of the dialogs. */
  picture?(name: string): Promise<unknown>
  /** Confirms the dialog in front and answers how large the saved file is. Android only: nobody can press a button in the simulator. */
  saveIn?(name: string): Promise<number>
  front?(): Promise<string>
}
const home = join(here, 'build', 'home')
let shell: { app: string; running?: Bun.Subprocess } = { app: '' }
const phones: Record<string, Phone> = {
  mac: {
    install: async (app) => { shell.app = app },
    start: async () => { shell.running = Bun.spawn([join(shell.app, 'Contents/MacOS/CubeShell'), '6C5B7E0A-3F0E-4F0B-9B57-0A1D2C3E4F50'], { env: { ...process.env, HOME: home, CFFIXED_USER_HOME: home }, stdout: Bun.file(join(here, 'build', 'shell.log')), stderr: Bun.file(join(here, 'build', 'shell-errors.log')) }) },
    stop: async () => { shell.running?.kill(9); await shell.running?.exited }
  },
  android: {
    install: (app) => $`adb install -r ${app}`.quiet(),
    async start() {
      await $`adb reverse tcp:8000 tcp:8000`.quiet()
      await $`adb reverse tcp:8001 tcp:8001`.quiet()
      await $`adb shell monkey -p ${APP} -c android.intent.category.LAUNCHER 1`.quiet()
    },
    stop: async () => $`adb shell am force-stop ${APP}`.quiet(),
    picture: async (name) => $`adb exec-out screencap -p > shots/${name}.png`.quiet(),
    front: async () => (await $`adb shell dumpsys window | grep mCurrentFocus`.nothrow().text()).trim(),
    async saveIn(name) {
      const button = await until('The save button', async () => {
        await $`adb shell uiautomator dump /sdcard/view.xml`.quiet().nothrow()
        return /<node[^>]*text="save"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/i.exec(await $`adb shell cat /sdcard/view.xml`.quiet().nothrow().text())
      })
      const [left, top, right, bottom] = button.slice(1).map(Number)
      await $`adb shell input tap ${(left + right) / 2} ${(top + bottom) / 2}`.quiet()
      return until('The saved file', async () => Number(await $`adb shell stat -c %s /sdcard/Download/${name}`.quiet().nothrow().text()) || undefined, 30)
    }
  },
  ios: {
    install: async (app) => $`xcrun simctl install booted ${app}`.quiet(),
    start: async () => $`xcrun simctl launch booted ${APP}`.quiet(),
    stop: async () => $`xcrun simctl terminate booted ${APP}`.quiet().nothrow(),
    picture: async (name) => $`xcrun simctl io booted screenshot shots/${name}.png`.quiet()
  }
}

const OPEN = `const db = await new Promise((done, no) => { const r = indexedDB.open('smart-cube-coach'); r.onsuccess = () => done(r.result); r.onerror = () => no(r.error) })`
const FILL = `(async () => { ${OPEN}
  const t = db.transaction(['solves', 'stages', 'settings'], 'readwrite'), now = Date.now(), names = ['Cross', 'F2L 1', 'F2L 2', 'F2L 3', 'F2L 4', 'OLL', 'PLL']
  for (let i = 0; i < ${SOLVES}; i++) {
    const offsets = Array.from({ length: 56 }, (_, turn) => turn * 290 + (i * turn) % 90), endedAt = now - i * 1500000
    t.objectStore('solves').put({ id: 'made-' + i, sessionId: 'default', source: 'cube', puzzle: '3x3x3', scramble: "R U R' U'", scrambleGenerator: 'made up', startedAt: endedAt - offsets.at(-1), endedAt, penalty: 'none', analysisVersion: '10', rawEventIds: [], moves: offsets.map((_, turn) => 'RUFLDB'[(i + turn) % 6]), moveOffsetsMs: offsets })
    names.forEach((name, stage) => t.objectStore('stages').put({ id: 'made-' + i + '-' + name, solveId: 'made-' + i, method: 'CFOP', name, startEvent: stage * 8, firstMoveEvent: stage * 8, endEvent: stage * 8 + 7, moveCount: 8, rotationCount: 0, recognitionMs: 300 + i % 200, executionMs: 1500, tps: 5, confidence: 1 }))
  }
  t.objectStore('settings').put({ key: 'updates.check', value: { plan: 'first-pair', since: 7 } })
  await new Promise((done, no) => { t.oncomplete = done; t.onerror = () => no(t.error) }); db.close()
  localStorage.setItem('smartcube-coach:cube-mac:MADE_UP', 'known'); return 'filled' })()`
const KEPT = `(async () => { ${OPEN}
  const all = (name) => new Promise((done) => { const r = db.transaction(name).objectStore(name).getAll(); r.onsuccess = () => done(r.result) })
  const solves = (await all('solves')).filter((s) => s.id.startsWith('made-')), stages = await all('stages'), plan = (await all('settings')).find((s) => s.key === 'updates.check'); db.close()
  let sum = 7; for (const letter of JSON.stringify([solves, stages, plan])) sum = (sum * 31 + letter.charCodeAt(0)) % 4294967291
  return [solves.length, stages.length, sum, plan?.value.plan, localStorage.getItem('smartcube-coach:cube-mac:MADE_UP')].join(' ') })()`

type Status = { build: string; version: string; next: string; failed: string[] }
const status = () => ask<Status>('Capacitor.Plugins.Updates.status()')

async function run(phone: Phone, first: string, second: string) {
  mkdirSync('shots', { recursive: true })
  talk()
  const from = Date.now()
  const ok = (text: string) => console.log(`ok  ${((Date.now() - from) / 1000).toFixed(0).padStart(4)} s  ${text}`)
  const equal = (what: string, value: unknown, wanted: unknown) => { if (value !== wanted) throw new Error(`${what}: ${JSON.stringify(value)}, not ${JSON.stringify(wanted)}`) }
  const again = async () => {
    await phone.stop()
    seen = { at: 0 }
    question = undefined
    await phone.start()
  }
  const shows = (mark: Mark, seconds?: number) => until(`Pages ${mark}`, () => seen.mark === mark && seen.isUp, seconds)
  const comes = (version: string) => until(`Version ${version} on the phone`, async () => (await status()).next === version)
  let kept = ''
  const untouched = async () => equal('What is stored', await ask(KEPT), kept)

  await publish('A')
  await phone.install(first)
  await again()
  await shows('A', 240)
  await ask(FILL)
  kept = await ask<string>(KEPT)
  equal('Solves', kept.split(' ')[0], String(SOLVES))
  await again()
  await shows('A')
  await until('The first look', () => files.includes('latest.json'))
  await pause(1500)
  equal('Version', (await status()).next, '')
  ok(`${SOLVES} solves are stored, and the same pages on the website change nothing`)

  const b = await publish('B')
  await again()
  await shows('A')
  await comes(b)
  equal('Pages while they run', seen.mark, 'A')
  ok(`a new version came in the background, ${files.length - 1} files, and the running pages stayed`)
  await again()
  await shows('B')
  await untouched()
  ok('the next start shows it, with all solves, the plan and the known cube')

  await web?.stop(true)
  await again()
  await shows('B')
  await pause(1500)
  await untouched()
  ok('it starts without a network')

  const c = await publish('C', { only: 4 })
  await again()
  await shows('B')
  await until('The break in the download', () => isBroken)
  await pause(1500)
  equal('Half a version', (await status()).next, '')
  const came = files.length - 1
  await again()
  await shows('B')
  ok(`half a download (${came} files) is not used`)
  await publish('C')
  await again()
  await shows('B')
  await comes(c)
  const rest = files.length - 1
  await again()
  await shows('C')
  await untouched()
  ok(`the next look brought only the other ${rest} files`)

  const e = await publish('E', { wait: 1500 })
  await again()
  await shows('C')
  await until('Two files', () => files.length > 2)
  await phone.stop()
  await publish('E')
  await again()
  await shows('C')
  await comes(e)
  await again()
  await shows('E')
  await untouched()
  ok('closed in the middle of a download: it goes on at the next start')

  const d = await publish('D')
  await again()
  await shows('E')
  await comes(d)
  await again()
  await until('The broken pages', () => seen.mark === 'D')
  const shown = Date.now()
  await shows('E', 60)
  await untouched()
  equal('Broken versions', (await status()).failed.join(), d)
  ok(`a version that does not start: the last good one was back by itself after ${((Date.now() - shown) / 1000).toFixed(0)} seconds`)
  await again()
  await shows('E')
  await pause(3000)
  equal('The broken version again', (await status()).next, '')
  ok('the broken version is not taken a second time')

  const f = await publish('F')
  await again()
  await shows('E')
  await comes(f)
  for (const _ of [1, 2]) {
    await again()
    await until('The broken pages', () => seen.mark === 'F')
  }
  await again()
  await shows('E')
  await untouched()
  ok('a broken version that is closed twice: the third start shows the last good one')

  const h = await publish('H')
  await again()
  await shows('E')
  await comes(h)
  await again()
  await until('The bar over a page that fell over', () => seen.mark === 'H' && seen.isUp)
  equal('The page', await ask(`document.querySelector('[data-broken]') ? 'broken' : new Promise((done) => setTimeout(() => done(document.querySelector('[data-broken]') ? 'broken' : 'whole'), 2000))`), 'broken')
  await shows('E', 60)
  await untouched()
  ok('a version whose first page breaks is left too, although its bar is there')

  const g = await publish('G')
  await again()
  await shows('E')
  await comes(g)
  await ask('setTimeout(() => Capacitor.Plugins.Updates.restart(), 300) && 1')
  await shows('G')
  await untouched()
  ok('the repair is taken, also without closing the app')

  await publish('E')
  await again()
  await shows('G')
  await comes(e)
  await again()
  await shows('E')
  ok('the website went back to an older version, and so did the phone')

  await web?.stop(true)
  await phone.install(second)
  await again()
  await shows('A')
  await untouched()
  const { version, failed } = await status()
  equal('Version after the installation', `${version}${failed}`, '')
  ok('a newly installed app starts with its own pages, and every solve is still there')

  if (!phone.picture) return
  const size = 12_000_000
  await phone.picture('start')
  await ask(`(window.handed = '', Capacitor.Plugins.HandOver.save({ name: 'backup.json', type: 'application/json', text: 'x'.repeat(${size}) }).then((answer) => { window.handed = JSON.stringify(answer) }, (error) => { window.handed = 'error ' + error }), 1)`)
  await pause(5000)
  await phone.picture('save')
  if (phone.saveIn) {
    equal('Size of the saved file', await phone.saveIn('backup.json'), size)
    equal('Answer', await until('The answer', () => ask<string>('window.handed')), '{"isDone":true}')
  } else equal('The app behind the dialog', await ask('1 + 1'), 2)
  ok('a backup of 12 MB can be saved')
  await again()
  await shows('A')
  await ask(`(location.hash = '#/sheets/pll', 1)`)
  await pause(4000)
  await ask('(window.print(), 1)')
  await pause(5000)
  await phone.picture('print')
  const front = await phone.front?.()
  if (front !== undefined && !/print/i.test(front)) throw new Error(`No print dialog: ${front}`)
  ok('a sheet can be printed')
}

const [, , what, first, second] = process.argv
if (what === 'make') await make()
else {
  const phone = phones[what]
  if (!phone || !existsSync(first) || !existsSync(second)) throw new Error('android|ios|mac <app> <newer app>')
  await run(phone, first, second).finally(() => phone.stop())
  process.exit(0)
}
