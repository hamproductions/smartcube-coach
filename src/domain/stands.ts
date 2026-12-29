import { conjugateQuaternion, multiplyQuaternions, type Quaternion } from './gyro'

/** For each side of the cube, the side it lies on: "URFDLB" is a cube that lies as it should. */
export type Stand = string

const FACES = 'URFDLB'
const NORMALS: Record<string, [number, number, number]> = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] }
export const STILL: Quaternion = { x: 0, y: 0, z: 0, w: 1 }
function turned(rotation: Quaternion, [x, y, z]: [number, number, number]) {
  const result = multiplyQuaternions(multiplyQuaternions(rotation, { x, y, z, w: 0 }), conjugateQuaternion(rotation))
  return [result.x, result.y, result.z]
}

const sideAt = (direction: number[]) => [...FACES].reduce((best, face) => {
  const along = (side: string) => NORMALS[side].reduce((sum, value, index) => sum + value * direction[index], 0)
  return along(face) > along(best) ? face : best
})

const quarter = (x: number, y: number, z: number): Quaternion => ({ x: x * Math.SQRT1_2, y: y * Math.SQRT1_2, z: z * Math.SQRT1_2, w: Math.SQRT1_2 })

/** The 24 ways a cube can stand, by where each side goes. */
export const STANDS = (() => {
  const found = new Map<Stand, Quaternion>()
  const open = [STILL]
  while (open.length) {
    const rotation = open.pop()!
    const sides = [...FACES].map((face) => sideAt(turned(rotation, NORMALS[face]))).join('')
    if (found.has(sides)) continue
    found.set(sides, rotation)
    open.push(...[quarter(1, 0, 0), quarter(0, 1, 0), quarter(0, 0, 1)].map((step) => multiplyQuaternions(step, rotation)))
  }
  return found
})()

const dot = (a: Quaternion, b: Quaternion) => a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w
export const apart = (a: Quaternion, b: Quaternion) => 2 * Math.acos(Math.min(1, Math.abs(dot(a, b)))) * 180 / Math.PI

/** The stand a cube is in that was turned away from lying as it should. */
export const standOf = (away: Quaternion) => [...STANDS].map(([stand, way]) => ({ stand, distance: apart(way, away) })).sort((left, right) => left.distance - right.distance)[0].stand
