import type { KPuzzle } from 'cubing/kpuzzle'
import { TRAILING_MS } from '../../../device/screenCube'
import type { AlgorithmRecord } from '../../../domain/models'
import { STRAIGHT, throughGrip, type Grip } from './grips'
import type { Pose } from './pose'
import { RemoteCase } from './remoteCase'

/** Four equal quarter turns leave the case as it was, so they are free to mean something. */
export const SPIN = 4
const SPIN_PAUSE_MS = 2000
/** After this long the cube may have been put down and picked up another way. */
const FORGET_HOLD_MS = 30_000

/** `trailing`: a turn that still belongs to the case before. `next` and `again`: one side four times, forwards or back. */
export type TurnOutcome = 'trailing' | 'turned' | 'solved' | 'next' | 'again'

/** Case after case on one pair of hands: what one case shows about how the cube is held counts for the next. */
export class RemoteRun {
  remote?: RemoteCase
  private grip: Grip = STRAIGHT
  private gripIsSure = false
  private likely?: Grip
  private lastTurnAt = Number.NEGATIVE_INFINITY
  private spin: string[] = []
  private isTrailing?: (move: string) => boolean

  /** With a gyroscope the hold is read, and only has to be shown once. */
  constructor(private readonly puzzle: KPuzzle, private readonly poseNow: () => Pose | undefined = () => undefined) {}

  private get pose() {
    const pose = this.poseNow()
    return pose?.isLive ? pose : undefined
  }

  show(record: AlgorithmRecord | undefined) {
    this.likely = this.remote?.otherGrip ?? this.likely
    const before = this.grip
    if (this.pose) {
      this.grip = this.pose.begin()
      this.gripIsSure = this.pose.isSure
    }
    this.remote = record && new RemoteCase(this.puzzle, record, this.grip, this.gripIsSure, [this.likely, before, ...(this.pose?.perhaps ?? [])].filter((grip) => grip !== undefined))
    this.spin = []
  }

  /** Something else ended with a turn at this time. What follows at once still belongs to it. */
  endedBefore(at: number) {
    this.lastTurnAt = at
    this.isTrailing = () => true
  }

  /** Whether more was turned than the four turns that ask for the next case. */
  get tried() { return (this.remote?.turns ?? 0) - this.spun }
  get isTried() { return this.tried > 0 }
  private get spun() { return this.spin.length === SPIN && this.spin.every((move) => move === this.spin[0]) ? SPIN : 0 }

  turn(move: string, at: number): TurnOutcome {
    const still = at - this.lastTurnAt
    this.lastTurnAt = at
    if (!this.remote) return 'trailing'
    if (this.isTrailing && still < TRAILING_MS && this.isTrailing(move)) return 'trailing'
    this.isTrailing = undefined
    if (still > FORGET_HOLD_MS && this.gripIsSure && !this.remote.turns) {
      this.gripIsSure = false
      if (this.pose) this.pose.isSure = false
      this.remote = new RemoteCase(this.puzzle, this.remote.record, this.grip)
    }
    if (!this.remote.turns) this.pose?.settle()
    this.count(move, still)
    if (this.remote.turn(move)) {
      const { grip, isSure } = this.remote.gripAfter
      this.gripIsSure = isSure && ((this.gripIsSure && this.remote.grip === this.grip) || this.remote.showsHold)
      this.grip = grip
      if (this.remote.showsHold) this.pose?.learn(this.remote.grip)
      this.likely = undefined
      const solvedWith = this.remote.grip
      this.isTrailing = (next) => [solvedWith, this.pose?.grip ?? this.grip].some((held) => throughGrip(next, held)[0] === 'U')
      return 'solved'
    }
    return this.asked(move)
  }

  /** Something else follows the solved case, on the same cube. */
  goOn(move: string, at: number): TurnOutcome {
    this.count(move, at - this.lastTurnAt)
    this.lastTurnAt = at
    this.remote?.goOn(move)
    return this.asked(move)
  }

  private count(move: string, still: number) { this.spin = still > SPIN_PAUSE_MS ? [move] : [...this.spin, move].slice(-SPIN) }

  private asked(move: string): TurnOutcome {
    if (!this.spun) return 'turned'
    this.isTrailing = (next) => next[0] === move[0]
    return move.endsWith("'") ? 'again' : 'next'
  }
}
