// How long the built app needs until the first solve can start: scramble on screen, cube drawn, Connect usable.
// bun scripts/start-time.ts <built folder> [solves] [runs]   Headless Chrome, slowed down four times to stand in for a phone.
import { mkdtempSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { Glob } from 'bun'

const [folder, solves = '0', runs = '5'] = process.argv.slice(2)
const chrome = [...new Glob('chrome-*/**/MacOS/Google Chrome for Testing').scanSync(join(homedir(), '.agent-browser/browsers'))].sort().at(-1)!
const profile = mkdtempSync(join(tmpdir(), 'start-time-'))
const server = Bun.serve({ port: 0, hostname: '127.0.0.1', async fetch(request) {
  const path = new URL(request.url).pathname
  const file = Bun.file(join(folder, path === '/' ? 'index.html' : path))
  return await file.exists() ? new Response(file) : new Response('no', { status: 404 })
} })
const address = `http://127.0.0.1:${server.port}/`
const browser = Bun.spawn([join(homedir(), '.agent-browser/browsers', chrome), '--headless=new', '--mute-audio', '--use-mock-keychain', '--password-store=basic', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stderr: 'pipe', stdout: 'ignore' })

let opened = ''
for await (const chunk of browser.stderr) {
  opened += new TextDecoder().decode(chunk)
  if (/ws:\/\/\S+/.test(opened)) break
}
const port = new URL(/ws:\/\/\S+/.exec(opened)![0]).port
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json() as Array<{ type: string; webSocketDebuggerUrl: string }>).find((entry) => entry.type === 'page')!
const socket = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((done) => { socket.onopen = done })
let last = 0
const waiting = new Map<number, (value: any) => void>()
socket.onmessage = ({ data }) => { const answer = JSON.parse(data as string); waiting.get(answer.id)?.(answer.result); waiting.delete(answer.id) }
const send = (method: string, params = {}) => new Promise<any>((done) => { waiting.set(last += 1, done); socket.send(JSON.stringify({ id: last, method, params })) })
const run = async (expression: string) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value

const watch = `(() => {
  const at = window.__at = {}
  const look = () => {
    const now = performance.now()
    if (!at.page && document.querySelector('main')) at.page = now
    if (!at.scramble && document.querySelectorAll('[aria-label="Scramble"] [data-state]').length > 10) at.scramble = now
    if (!at.cube && document.querySelector('main canvas')) at.cube = now
    if (!at.ready && at.page && at.scramble && at.cube) requestAnimationFrame(() => { at.ready ??= performance.now() })
    if (!at.ready) requestAnimationFrame(look)
  }
  look()
})()`

const seed = `(async () => {
  const db = await new Promise((done) => { const open = indexedDB.open('smart-cube-coach'); open.onsuccess = () => done(open.result) })
  const names = ['Cross', 'F2L 1', 'F2L 2', 'F2L 3', 'F2L 4', 'OLL', 'PLL']
  const moves = Array.from({ length: 62 }, (_, index) => ['R', "U'", 'F', 'L', "D'", 'B'][index % 6])
  for (let from = 0; from < ${Number(solves)}; from += 500) {
    const tx = db.transaction(['solves', 'stages'], 'readwrite')
    for (let index = from; index < Math.min(${Number(solves)}, from + 500); index += 1) {
      const start = Date.now() - (${Number(solves)} - index) * 900000
      tx.objectStore('solves').put({ id: 'made-up-' + index, sessionId: 'default', puzzle: '3x3x3', scramble: "R U F D L B", scrambleGenerator: 'made-up', startedAt: start, endedAt: start + 14000 + (index * 37) % 9000, penalty: 'none', analysisVersion: 'imported', rawEventIds: [], moves, moveOffsetsMs: moves.map((_, move) => move * 230), source: 'acubemy' })
      names.forEach((name, stage) => tx.objectStore('stages').put({ id: 'made-up-' + index + name, solveId: 'made-up-' + index, method: 'CFOP', name, startEvent: stage * 8, firstMoveEvent: stage * 8, endEvent: stage * 8 + 7, moveCount: 8, rotationCount: 0, confidence: 1, recognitionMs: 300 + index % 700, executionMs: 1200, tps: 5.5 }))
    }
    await new Promise((done) => { tx.oncomplete = done })
  }
  db.close()
})()`

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))
const ready = async () => { for (let tries = 0; tries < 300; tries += 1) { const at = await run('JSON.stringify(window.__at ?? {})'); if (at && JSON.parse(at).ready) return JSON.parse(at) as Record<string, number>; await pause(50) } return undefined }

try {
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: watch })
  await send('Page.navigate', { url: `${address}#/solve` })
  await ready()
  if (Number(solves)) await run(seed)
  const all: Array<Record<string, number>> = []
  await send('Emulation.setCPUThrottlingRate', { rate: 4 })
  for (let index = 0; index < Number(runs); index += 1) {
    await send('Page.navigate', { url: 'about:blank' })
    await send('Page.navigate', { url: `${address}#/solve` })
    const at = await ready()
    if (at) all.push(at)
    await pause(3500)
  }
  const median = (key: string) => Math.round(all.map((at) => at[key]).sort((left, right) => left - right)[Math.floor(all.length / 2)])
  console.log(`${folder} with ${solves} solves, ${all.length} of ${runs} starts: page ${median('page')} ms, cube ${median('cube')} ms, scramble ${median('scramble')} ms, ready ${median('ready')} ms (${all.map((at) => Math.round(at.ready)).join(', ')})`)
} finally {
  browser.kill()
  await browser.exited
  server.stop(true)
  rmSync(profile, { recursive: true, force: true })
}
