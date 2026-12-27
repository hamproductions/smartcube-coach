import { describe, expect, it, vi } from 'vitest'

vi.mock('three', async (original) => {
  const three = await original<typeof import('three')>()
  class WebGLRenderer {
    domElement = document.createElement('canvas')
    setPixelRatio() {}
    setSize() {}
    render() {}
  }
  class PMREMGenerator {
    fromScene() { return { texture: null } }
    dispose() {}
  }
  return { ...three, WebGLRenderer, PMREMGenerator }
})

const { CubeRenderer } = await import('./CubeRenderer')

type Inside = { step(now: number): void; animations: unknown[]; queue: unknown[]; cubies: Array<{ mesh: { position: { toArray(): number[] }; quaternion: { angleTo(other: unknown): number } } }> }
const inside = (cube: InstanceType<typeof CubeRenderer>) => cube as unknown as Inside

const sameCube = (left: Inside, right: Inside) => left.cubies.every(({ mesh }, index) => {
  const other = right.cubies[index].mesh
  return mesh.position.toArray().every((value, axis) => value - other.position.toArray()[axis] === 0) && mesh.quaternion.angleTo(other.quaternion) < 1e-3
})

describe('turns on the drawn cube', () => {
  it('starts a new turn while the one before it is still moving', () => {
    const cube = new CubeRenderer()
    cube.enqueue(['R'])
    inside(cube).step(0)
    cube.enqueue(['U'])
    inside(cube).step(16)
    expect(inside(cube).queue).toHaveLength(0)
    expect(inside(cube).animations).toHaveLength(1)
  })

  it('moves both halves of a slice together', () => {
    const cube = new CubeRenderer()
    cube.enqueue(['R'])
    inside(cube).step(0)
    cube.enqueue(["L'"])
    inside(cube).step(16)
    expect(inside(cube).animations).toHaveLength(2)
  })

  it('plays turns that are queued together one after the other', () => {
    const cube = new CubeRenderer()
    cube.enqueue(['R', 'U', 'F'])
    inside(cube).step(0)
    inside(cube).step(16)
    expect(inside(cube).animations).toHaveLength(1)
    expect(inside(cube).queue).toHaveLength(2)
  })

  it('ends on the right cube whatever the timing', () => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const faces = ['R', 'L', 'U', 'D', 'F', 'B', 'M', 'r', 'x']
    for (let round = 0; round < 40; round += 1) {
      const moves = Array.from({ length: 30 }, () => faces[Math.floor(random() * faces.length)] + ['', "'", '2'][Math.floor(random() * 3)])
      const live = new CubeRenderer()
      let now = 0
      for (let at = 0; at < moves.length;) {
        const size = random() < 0.2 ? 3 : 1
        live.enqueue(moves.slice(at, at + size))
        at += size
        for (let frames = Math.floor(random() * 6); frames > 0; frames -= 1) inside(live).step(now += 16.7)
      }
      for (let frames = 0; frames < 200; frames += 1) inside(live).step(now += 16.7)
      const instant = new CubeRenderer()
      instant.applyInstant(moves)
      expect(inside(live).queue).toHaveLength(0)
      expect(sameCube(inside(live), inside(instant)), moves.join(' ')).toBe(true)
    }
  })
})
