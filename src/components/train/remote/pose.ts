import { conjugateQuaternion, gyroSensorQuaternion, multiplyQuaternions, normalizeQuaternion, type Quaternion } from '../../../domain/gyro'
import { solverMove } from '../cases/caseState'
import { GRIPS, STRAIGHT, after, undo, type Grip } from './grips'

const FACES = 'URFDLB'
const NORMALS: Record<string, [number, number, number]> = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] }
const STILL: Quaternion = { x: 0, y: 0, z: 0, w: 1 }
/** How far the middle of the hands moves towards where a case was started from. The sensor drifts, and people shift in their seat. */
const RECENTRE = 0.35

const dot = (a: Quaternion, b: Quaternion) => a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w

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
const STANDS = (() => {
  const found = new Map<Grip, Quaternion>()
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

/** A cube is leaned far more often than it is turned over. Another side on top has to be this much nearer, a turn round the top this much. */
const TURNED_OVER = 25
const TURNED_ROUND = 5

const apart = (a: Quaternion, b: Quaternion) => 2 * Math.acos(Math.min(1, Math.abs(dot(a, b)))) * 180 / Math.PI

/** Two stands this close to each other in cost cannot be told apart by a leaning cube. */
const AMBIGUOUS = 45

function byDistance(rotation: Quaternion, before: Grip) {
  const cost = ([stand, way]: [Grip, Quaternion]) => apart(way, rotation) + (stand === before ? 0 : stand.indexOf('U') === before.indexOf('U') ? TURNED_ROUND : TURNED_OVER)
  return [...STANDS].map((entry) => ({ entry, cost: cost(entry) })).sort((a, b) => a.cost - b.cost)
}

const nearest = (rotation: Quaternion, before: Grip) => byDistance(rotation, before)[0].entry

function towards(from: Quaternion, to: Quaternion, share: number): Quaternion {
  const sign = dot(from, to) < 0 ? -1 : 1
  const mix = (a: number, b: number) => a + (b * sign - a) * share
  return normalizeQuaternion({ x: mix(from.x, to.x), y: mix(from.y, to.y), z: mix(from.z, to.z), w: mix(from.w, to.w) }) ?? from
}

/**
 * Where the cube stands in the hands, from its gyroscope.
 *
 * `home` is the cube as it was held in the middle of the hands. Everything after is a turn away
 * from it, split into the nearest of 24 stands and a tilt. The stand says which reported side lies
 * where, the tilt is what the cube on the screen shows. Checked on real solves: `conj(home) * sensor`
 * gives readable turns, the other orders do not.
 */
export class Pose {
  private readonly hold: Grip
  private home?: Quaternion
  private sensor?: Quaternion
  /** For each reported side, the side of the hands it lies on when the cube is home. */
  private atHome: Grip
  private stand: Grip = STRAIGHT
  /** Whether a case has shown how the cube is held. */
  isSure = false
  /** Other ways the cube may have been held when the case began, the likeliest first. */
  perhaps: Grip[] = []

  constructor(rotation: string) {
    this.hold = [...FACES].map((face) => solverMove(face, rotation)).join('')
    this.atHome = this.hold
  }

  get isLive() { return this.sensor !== undefined }

  feel(quaternion: Quaternion) {
    const sensor = gyroSensorQuaternion(quaternion)
    if (!sensor) return
    this.sensor = sensor
    this.home ??= sensor
  }

  private get away() {
    return this.home && this.sensor ? multiplyQuaternions(conjugateQuaternion(this.home), this.sensor) : STILL
  }

  private gripFor(stand: Grip) { return after(undo(this.hold), after(stand, this.atHome)) }

  /** The hold right now, in the solver's own frame. */
  get grip() { return this.gripFor(nearest(this.away, this.stand)[0]) }

  /** A new case is shown upright, whatever way the cube is held at that moment. */
  begin() {
    const [best, ...others] = byDistance(this.away, this.stand)
    this.stand = best.entry[0]
    this.perhaps = others.filter(({ cost }) => cost - best.cost < AMBIGUOUS).map(({ entry }) => this.gripFor(entry[0]))
    return this.gripFor(this.stand)
  }

  /** The case that began last was turned with the cube held like this. */
  learn(grip: Grip) {
    this.atHome = after(undo(this.stand), after(this.hold, grip))
    this.isSure = true
  }

  /** The first turn is made with the hands where they feel at home. */
  settle(share = this.isSure ? RECENTRE : 1) {
    if (!this.home || !this.sensor) return
    const upright = multiplyQuaternions(this.sensor, conjugateQuaternion(nearest(this.away, this.stand)[1]))
    this.home = towards(this.home, upright, share)
  }

  /** How the cube on the screen leans, seen by the solver. */
  get lean(): Quaternion | null {
    if (!this.isLive) return null
    const hands = STANDS.get(this.atHome) ?? STILL
    const since = multiplyQuaternions(this.away, conjugateQuaternion(STANDS.get(this.stand) ?? STILL))
    return multiplyQuaternions(multiplyQuaternions(hands, since), conjugateQuaternion(hands))
  }
}

export const everyStand = () => GRIPS.every((grip) => STANDS.has(grip)) && STANDS.size === GRIPS.length
