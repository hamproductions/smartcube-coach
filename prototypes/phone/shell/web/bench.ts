import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import stream from '../../shared/stream.json'
import { bytesOf, type CubeLink } from '../../../../phone/src/link'

type BenchPlugin = {
  play(): Promise<void>
  stop(): Promise<void>
  save(options: { page: string }): Promise<void>
  addListener(name: 'packet' | 'located' | 'finish', listener: (data: { value: string }) => void): Promise<PluginListenerHandle>
}

const plugin = registerPlugin<BenchPlugin>('CubeBench')
const inShell = Capacitor.isNativePlatform()
const speed = Number(new URLSearchParams(location.search).get('speed') ?? 1)
const seconds = Number(new URLSearchParams(location.search).get('seconds') ?? 60)

export const state = ((globalThis as unknown as { bench: { locate: boolean; everyFrame: boolean; turns: number; frames: number[]; draws: Array<[number, number]> } }).bench ??= { locate: true, everyFrame: true, turns: 0, frames: [], draws: [] })
const arrivals: Array<[number, number]> = []

let worker: Worker | undefined

function playInPage(onPacket: (hex: string, sentAt: number, turns: number) => void, onFinish: () => void) {
  worker?.terminate()
  const code = `onmessage = ({ data: { packets, speed, seconds } }) => {
    const begin = performance.now() + 100; let next = 0
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => {
      while (next < packets.length && performance.now() >= begin + packets[next].t / speed) { postMessage([next, performance.timeOrigin + performance.now()]); next += 1 }
      if (next >= packets.length || packets[next].t / speed > seconds * 1000) { setTimeout(() => postMessage([-1, 0]), 600); return }
      const rest = begin + packets[next].t / speed - performance.now()
      if (rest > 6) setTimeout(() => port2.postMessage(0), rest - 5); else port2.postMessage(0)
    }
    port2.postMessage(0)
  }`
  worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })))
  worker.onmessage = ({ data: [index, at] }) => index < 0 ? onFinish() : onPacket(stream.packets[index].hex, at - performance.timeOrigin, stream.packets[index].turns)
  worker.postMessage({ packets: stream.packets, speed, seconds })
}

let onValue: ((value: DataView) => void) | undefined
let index = 0

export async function startStream(listener: (value: DataView) => void) {
  onValue = listener
  index = 0
  arrivals.length = 0
  if (inShell) await plugin.play()
  else playInPage((hex, sentAt, turns) => { if (turns) arrivals.push([sentAt, turns]); onValue?.(bytesOf(hex)) }, () => void finish())
}

export async function stopStream() {
  onValue = undefined
  if (inShell) await plugin.stop()
  else worker?.terminate()
}

async function finish() {
  const page = JSON.stringify({ arrivals, frames: state.frames.slice(1), draws: state.draws, turns: state.turns, agent: navigator.userAgent })
  if (inShell) await plugin.save({ page })
  else document.title = 'BENCH_DONE', (globalThis as unknown as { benchResult: string }).benchResult = page
}

export async function whenLocated(go: () => void) {
  const begin = () => { state.locate = false; setTimeout(go, 400) }
  if (!inShell) { setTimeout(begin, 1500); return }
  await plugin.addListener('packet', ({ value }) => {
    const turns = stream.packets[index++]?.turns ?? 0
    if (turns) arrivals.push([performance.now(), turns])
    onValue?.(bytesOf(value))
  })
  await plugin.addListener('finish', () => void finish())
  await plugin.addListener('located', begin)
}

export const benchLink: CubeLink = {
  find: async () => ({ id: 'recorded', name: stream.name, manufacturerData: new Map([[1, manufacturerData()]]) }),
  open: async () => undefined,
  close: stopStream,
  services: async () => [{ uuid: stream.service, characteristics: [{ uuid: stream.characteristic, properties: { notify: true } }, { uuid: stream.writeCharacteristic, properties: { write: true } }] }],
  listen: (_id, _service, _characteristic, listener) => startStream(listener),
  silence: stopStream,
  write: async () => undefined
}

function manufacturerData() {
  const mac = stream.mac.split(':').map((pair) => parseInt(pair, 16)).reverse()
  return new DataView(Uint8Array.from([0, 0, 0, ...mac]).buffer)
}
