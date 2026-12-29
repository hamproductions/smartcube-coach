import { conjugateQuaternion, gyroSensorQuaternion, multiplyQuaternions, normalizeQuaternion, type Quaternion } from '../../../domain/gyro'
import { STANDS, STILL, apart } from '../../../domain/stands'
import type { CubeSide } from '../../../domain/turnedRound'
import { solverMove } from '../cases/caseState'
import { GRIPS, STRAIGHT, after, undo, type Grip } from './grips'

const FACES = 'URFDLB'
/** How far the middle of the hands moves towards where a case was started from. The sensor drifts, and people shift in their seat. */
const RECENTRE = 0.35

const dot = (a: Quaternion, b: Quaternion) => a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w

/** A cube is leaned far more often than it is turned over. Another side on top has to be this much nearer, a turn round the top this much. */
const TURNED_OVER = 25
const TURNED_ROUND = 5

/** No hand holds a cube as still as a table does. */
const MOVED_DEGREES = 1
const PUT_DOWN_MS = 3000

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
  /** How the cube lay when its gyroscope was heard for the first time. */
  lay?: Quaternion
  /** Where the cube lay when it last moved, and since when it has lain there. */
  private rest?: { sensor: Quaternion; since: number }
  /** For each reported side, the side of the hands it lies on when the cube is home. */
  private atHome: Grip
  private stand: Grip = STRAIGHT
  /** When the cube was last taken up after it had been put down. */
  pickedUpAt = Number.NEGATIVE_INFINITY
  /** Whether a case has shown how the cube is held. */
  isSure = false
  /** Other ways the cube may have been held when the case began, the likeliest first. */
  perhaps: Grip[] = []

  constructor(rotation: string) {
    this.hold = [...FACES].map((face) => solverMove(face, rotation)).join('')
    this.atHome = this.hold
  }

  get isLive() { return this.sensor !== undefined }

  feel(quaternion: Quaternion, at = performance.now()) {
    const sensor = gyroSensorQuaternion(quaternion)
    if (!sensor) return
    this.sensor = sensor
    this.lay ??= sensor
    if (!this.rest || apart(this.rest.sensor, sensor) > MOVED_DEGREES) {
      if (this.rest && at - this.rest.since > PUT_DOWN_MS) this.pickedUpAt = at
      this.rest = { sensor, since: at }
    }
    this.home ??= sensor
  }

  private get away() {
    return this.home && this.sensor ? multiplyQuaternions(conjugateQuaternion(this.home), this.sensor) : STILL
  }

  /** How the cube lies, as its gyroscope says. */
  get lies() { return this.sensor }

  /** The cube's own side that is on top, in the hold the case that began last is turned in. */
  get top() {
    const grip = this.gripFor(this.stand)
    return ([...FACES].find((_, reported) => grip[FACES.indexOf(this.hold[reported])] === 'U') ?? 'U') as CubeSide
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
