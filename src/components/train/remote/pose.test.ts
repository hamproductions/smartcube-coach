import type { KPuzzle } from 'cubing/kpuzzle'
import { puzzles } from 'cubing/puzzles'
import { beforeAll, describe, expect, it } from 'vitest'
import { conjugateQuaternion, multiplyQuaternions, type Quaternion } from '../../../domain/gyro'
import { faceTurnsOnly } from '../../../domain/faceTurnsOnly'
import { defaultAlgorithms } from '../../../domain/training'
import { reportedSides, type Side } from '../../../domain/cubeHold'
import { solverMove } from '../cases/caseState'
import { Pose, everyStand } from './pose'
import { RemoteRun, type TurnOutcome } from './remoteRun'

const HOLD = 'z2'
const about = (x: number, y: number, z: number, degrees: number): Quaternion => {
  const half = degrees * Math.PI / 360
  return { x: x * Math.sin(half), y: y * Math.sin(half), z: z * Math.sin(half), w: Math.cos(half) }
}
/** What the sensor of a cube reports for an orientation, the way `gyroSensorQuaternion` reads it back. */
const reported = ({ x, y, z, w }: Quaternion): Quaternion => ({ x, y: -z, z: y, w })
/** Where a cuber's rotation takes the cube: x follows R, y follows U, z follows F, all clockwise. */
const ROTATION: Record<string, Quaternion> = { x: about(1, 0, 0, -90), "x'": about(1, 0, 0, 90), x2: about(1, 0, 0, 180), y: about(0, 1, 0, -90), "y'": about(0, 1, 0, 90), y2: about(0, 1, 0, 180), z2: about(0, 0, 1, 180), z: about(0, 0, 1, -90) }

let puzzle: KPuzzle
beforeAll(async () => { puzzle = await puzzles['3x3x3'].kpuzzle() })
const record = (id: string) => defaultAlgorithms.find((entry) => entry.id === id)!
const quarters = (algorithm: string) => faceTurnsOnly(algorithm.replace(/2'/g, '2')).moves.flatMap((move) => move.endsWith('2') ? [move[0], move[0]] : [move])

/** A real cube with a gyroscope in two hands that turn it and lean it. */
class Hands {
  now = 0
  readonly pose = new Pose(HOLD)
  readonly run = new RemoteRun(puzzle, () => this.pose)
  /** The cube seen by the solver: white was up and green in front when the sensor was at zero. */
  private at: Quaternion = about(0.2, 0.9, 0.38, 140)
  private readonly zero = this.at
  private held = ''

  constructor(start: string) { for (const step of start.split(' ').filter(Boolean)) this.rotate(step) }

  rotate(step: string) {
    this.held = `${this.held} ${step}`.trim()
    this.at = multiplyQuaternions(this.zero, multiplyQuaternions(this.held.split(' ').reduce((all, name) => multiplyQuaternions(ROTATION[name], all), about(1, 0, 0, 0)), about(0, 1, 0, 0)))
    this.feel()
  }

  lean(degrees: number) { this.pose.feel(reported(multiplyQuaternions(this.zero, multiplyQuaternions(about(0.6, 0.8, 0, degrees), multiplyQuaternions(conjugateQuaternion(this.zero), this.at))))) }
  private feel() { this.pose.feel(reported(this.at)) }

  /** A side as it lies in the hands, reported by the cube. */
  turn(move: string, gap = 120): TurnOutcome {
    this.now += gap
    const side = reportedSides(this.held)[move[0] as Side]
    return this.run.turn(solverMove(side + move.slice(1), HOLD), this.now)
  }

  solve(id: string) {
    let outcome: TurnOutcome = 'turned'
    for (const [index, move] of quarters(record(id).algorithm).entries()) if (outcome !== 'solved') outcome = this.turn(move, index ? 120 : 900)
    return outcome
  }
}

describe('the hold read from the gyroscope', () => {
  it('knows all 24 stands', () => expect(everyStand()).toBe(true))

  it('follows the cube through any rotation between two cases, once one case has shown the hold', () => {
    for (const start of ['z2', 'z2 y', 'z2 y2', 'x']) {
      const hands = new Hands(start)
      hands.run.show(record('pll-t'))
      expect(hands.solve('pll-t'), start).toBe('solved')
      expect(hands.pose.isSure).toBe(true)
      for (const [rotation, id] of [['y', 'pll-ja'], ["y'", 'pll-y'], ['y2', 'oll-33'], ['x', 'pll-t'], ["x'", 'oll-45'], ['z', 'pll-y']]) {
        hands.rotate(rotation)
        hands.run.show(record(id))
        expect(hands.solve(id), `${start}, then ${rotation}`).toBe('solved')
        expect(hands.run.remote!.otherGrip).toBeUndefined()
      }
    }
  })

  it('shows a new case upright, and leans it the way the hands lean', () => {
    const hands = new Hands('z2')
    hands.run.show(record('pll-t'))
    expect(Math.abs(hands.pose.lean!.w)).toBeCloseTo(1)
    hands.rotate('y')
    expect(Math.abs(hands.pose.lean!.w)).toBeCloseTo(Math.SQRT1_2)
    const { x, y, z, w } = hands.pose.lean!
    expect([2 * (w * y + x * z), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)].map((value) => Math.round(value) + 0), 'a y turn takes the front to the left').toEqual([-1, 0, 0])
    hands.run.show(record('pll-y'))
    expect(Math.abs(hands.pose.lean!.w)).toBeCloseTo(1)
    hands.lean(20)
    expect(Math.abs(hands.pose.lean!.w)).toBeCloseTo(Math.cos(10 * Math.PI / 180))
  })
})
