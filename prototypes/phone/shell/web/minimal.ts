import { CubeRenderer } from '../../../../src/components/cube/CubeRenderer'
import { TurnDecoder } from '../../shared/decoder'
import stream from '../../shared/stream.json'
import { startStream, whenLocated } from './bench'

const host = document.getElementById('cube')!
const clock = document.getElementById('clock')!
document.getElementById('scramble')!.textContent = stream.scramble

const cube = new CubeRenderer()
host.append(cube.canvas)
cube.resize(host.clientWidth, host.clientHeight)
cube.start()

const decoder = new TurnDecoder(stream.mac)
let turns = 0
let startedAt = 0
let reference: { x: number; y: number; z: number; w: number } | undefined

const tick = () => {
  requestAnimationFrame(tick)
  if (startedAt) clock.textContent = ((performance.now() - startedAt) / 1000).toFixed(2)
}
tick()

void whenLocated(() => void startStream(async (value) => {
  for (const event of await decoder.decode(new Uint8Array(value.buffer))) {
    if (event.type === 'MOVE') {
      cube.enqueue([event.move])
      turns += 1
      if (turns > stream.scramble.split(' ').length && !startedAt) startedAt = performance.now()
    }
    if (event.type === 'GYRO') {
      const { x, y, z, w } = event.quaternion
      reference ??= { x: -x, y: -y, z: -z, w }
      const r = reference
      const relative = { x: r.w * x + r.x * w + r.y * z - r.z * y, y: r.w * y - r.x * z + r.y * w + r.z * x, z: r.w * z + r.x * y - r.y * x + r.z * w, w: r.w * w - r.x * x - r.y * y - r.z * z }
      cube.setOrientation({ x: relative.x, y: relative.z, z: -relative.y, w: relative.w })
    }
  }
}))
