/** Adds two measuring squares to the app's own CubeRenderer: grey level = turns that have started to move so far, black or white = frame drawn. */
export function instrument(source: string, target: 'web' | 'native') {
  const swap = (from: string, to: string) => {
    if (!source.includes(from)) throw new Error(`CubeRenderer changed, not found: ${from}`)
    source = source.replace(from, to)
  }
  swap('    this.build()\n  }', '    this.build()\n    this.marks = new Marks(this.scene, this.camera)\n  }')
  swap('  private frame = 0\n', '  private frame = 0\n  private marks!: Marks\n')
  swap('    const turn = this.queue.shift()!\n', '    const turn = this.queue.shift()!\n    this.marks.count(1)\n    this.dirty = true\n')
  swap('    if (!this.dirty) return\n', '    if (!this.dirty && !this.marks.everyFrame) return\n    this.marks.draw(now)\n')
  source += `
const bench = (globalThis as { bench?: { locate: boolean; everyFrame: boolean; turns: number; frames: number[]; draws: Array<[number, number]> } })
bench.bench ??= { locate: true, everyFrame: true, turns: 0, frames: [], draws: [] }

class Marks {
  private readonly turn: THREE.MeshBasicMaterial
  private readonly tick: THREE.MeshBasicMaterial
  private odd = false
  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    const square = new THREE.PlaneGeometry(0.06, 0.06)
    const add = (x: number) => {
      const material = new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, toneMapped: false })
      const mesh = new THREE.Mesh(square, material)
      mesh.position.set(x, -0.22, -1)
      mesh.renderOrder = 999
      mesh.frustumCulled = false
      camera.add(mesh)
      return material
    }
    this.turn = add(-0.22)
    this.tick = add(-0.16)
    scene.add(camera)
  }
  get everyFrame() { return bench.bench!.everyFrame }
  count(turns: number) { bench.bench!.turns += turns }
  draw(now: number) {
    const state = bench.bench!
    this.odd = !this.odd
    state.frames.push(now)
    if (state.turns !== (state.draws.at(-1)?.[1] ?? 0)) state.draws.push([performance.now(), state.turns])
    if (state.locate) { this.turn.color.setRGB(1, 0, 1); this.tick.color.setRGB(1, 0, 1); return }
    this.turn.color.setRGB(...level(state.turns % 4), THREE.SRGBColorSpace)
    this.tick.color.setRGB(...level(this.odd ? 3 : 0), THREE.SRGBColorSpace)
  }
}
const level = (step: number): [number, number, number] => [step / 3, step / 3, step / 3]
`
  if (target === 'native') {
    swap("import * as THREE from 'three'", "import * as THREE from 'three/webgpu'")
    swap('  readonly canvas: HTMLCanvasElement\n', '')
    swap('  private readonly renderer: THREE.WebGLRenderer\n', '')
    swap('  constructor(colours: CubeColours = DEFAULT_CUBE_COLOURS) {\n', '  constructor(private readonly renderer: THREE.WebGPURenderer, private readonly present: () => void, colours: CubeColours = DEFAULT_CUBE_COLOURS) {\n')
    source = source.replace(/    this\.renderer = new THREE\.WebGLRenderer[^\n]*\n    this\.renderer\.setPixelRatio[^\n]*\n/, '')
    source = source.replace(/    this\.canvas[^\n]*\n/g, '')
    swap('    this.renderer.render(this.scene, this.camera)\n', '    this.renderer.render(this.scene, this.camera)\n    this.present()\n')
    swap('    this.renderer.forceContextLoss()\n', '')
  }
  return source
}
