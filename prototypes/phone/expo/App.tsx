import { useEffect, useRef, useState } from 'react'
import { PixelRatio, StyleSheet, Text, View } from 'react-native'
import { requireNativeModule } from 'expo'
import { Canvas, type CanvasRef } from 'react-native-webgpu'
import * as THREE from 'three/webgpu'
import { TurnDecoder } from '../shared/decoder'
import stream from '../shared/stream.json'
import { ThreeCanvas } from './canvas'
import { CubeRenderer } from './generated/CubeRenderer'

type Quaternion = { x: number; y: number; z: number; w: number }
const bench = requireNativeModule('CubeBench')
const state = ((globalThis as any).bench ??= { locate: true, everyFrame: true, turns: 0, frames: [], draws: [] })
const SIZE = 380

function relativeTo(r: Quaternion, { x, y, z, w }: Quaternion) {
  return { x: r.w * x + r.x * w + r.y * z - r.z * y, y: r.w * y - r.x * z + r.y * w + r.z * x, z: r.w * z + r.x * y - r.y * x + r.z * w, w: r.w * w - r.x * x - r.y * y - r.z * z }
}

export default function App() {
  const canvas = useRef<CanvasRef>(null)
  const [startedAt, setStartedAt] = useState(0)

  useEffect(() => {
    let cube: CubeRenderer | undefined
    const subscriptions: Array<{ remove(): void }> = []
    void (async () => {
      const context = canvas.current!.getContext('webgpu')!
      const pixels = SIZE * PixelRatio.get()
      const surface = context.canvas as unknown as { width: number; height: number }
      surface.width = pixels
      surface.height = pixels
      const renderer = new THREE.WebGPURenderer({ antialias: true, alpha: true, canvas: new ThreeCanvas(context.canvas as never) as never, context: context as never })
      await renderer.init()
      cube = new CubeRenderer(renderer, () => context.present())
      cube.resize(pixels, pixels)
      cube.start()

      const decoder = new TurnDecoder(stream.mac)
      const arrivals: Array<[number, number]> = []
      let index = 0
      let turns = 0
      let reference: Quaternion | undefined
      subscriptions.push(
        bench.addListener('packet', async ({ value }: { value: string }) => {
          const expected = stream.packets[index++]?.turns ?? 0
          if (expected) arrivals.push([performance.now(), expected])
          const bytes = new Uint8Array(value.length / 2)
          for (let at = 0; at < bytes.length; at += 1) bytes[at] = parseInt(value.slice(at * 2, at * 2 + 2), 16)
          for (const event of await decoder.decode(bytes)) {
            if (event.type === 'MOVE') {
              cube!.enqueue([event.move])
              turns += 1
              if (turns === stream.scramble.split(' ').length + 1) setStartedAt(performance.now())
            }
            if (event.type === 'GYRO') {
              const { x, y, z, w } = event.quaternion
              reference ??= { x: -x, y: -y, z: -z, w }
              const turned = relativeTo(reference, { x, y, z, w })
              cube!.setOrientation({ x: turned.x, y: turned.z, z: -turned.y, w: turned.w })
            }
          }
        }),
        bench.addListener('located', () => { state.locate = false; setTimeout(() => bench.play(JSON.stringify(stream)), 400) }),
        bench.addListener('finish', () => bench.save(JSON.stringify({ arrivals, frames: state.frames.slice(1), draws: state.draws, turns: state.turns, agent: 'react-native' })))
      )
      bench.watch()
    })().catch((error) => { console.error(error); bench.save(JSON.stringify({ error: String(error), stack: error?.stack })) })
    return () => { subscriptions.forEach((item) => item.remove()); cube?.dispose() }
  }, [])

  return (
    <View style={styles.page}>
      <Text style={styles.scramble}>{stream.scramble}</Text>
      <Canvas ref={canvas} style={styles.cube} />
      <Clock startedAt={startedAt} />
    </View>
  )
}

function Clock({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (!startedAt) return
    let frame = 0
    const step = () => { setNow(performance.now()); frame = requestAnimationFrame(step) }
    step()
    return () => cancelAnimationFrame(frame)
  }, [startedAt])
  return <Text style={styles.clock}>{(startedAt ? Math.max(0, now - startedAt) / 1000 : 0).toFixed(2)}</Text>
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#101114', alignItems: 'center', justifyContent: 'space-between' },
  scramble: { color: '#f4f4f0', fontSize: 20, fontWeight: '600', textAlign: 'center', paddingTop: 48, paddingHorizontal: 20 },
  cube: { width: SIZE, height: SIZE },
  clock: { color: '#f4f4f0', fontSize: 84, fontWeight: '800', fontVariant: ['tabular-nums'], paddingBottom: 72 }
})
