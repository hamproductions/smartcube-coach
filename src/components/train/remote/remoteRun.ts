import type { KPuzzle } from 'cubing/kpuzzle'
import { TRAILING_MS } from '../../../device/screenCube'
import type { AlgorithmRecord } from '../../../domain/models'
import { STRAIGHT, throughGrip, type Grip } from './grips'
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

  constructor(private readonly puzzle: KPuzzle) {}

  show(record: AlgorithmRecord | undefined) {
    this.likely = this.remote?.otherGrip ?? this.likely
    this.remote = record && new RemoteCase(this.puzzle, record, this.grip, this.gripIsSure, this.likely)
    this.spin = []
  }

  /** Something else ended with a turn at this time. What follows at once still belongs to it. */
  endedBefore(at: number) {
    this.lastTurnAt = at
    this.isTrailing = () => true
  }

  /** Whether more was turned than the four turns that ask for the next case. */
  get isTried() { return (this.remote?.turns ?? 0) > this.spun }
  private get spun() { return this.spin.length === SPIN && this.spin.every((move) => move === this.spin[0]) ? SPIN : 0 }

  turn(move: string, at: number): TurnOutcome {
    const still = at - this.lastTurnAt
    this.lastTurnAt = at
    if (!this.remote) return 'trailing'
    if (this.isTrailing && still < TRAILING_MS && this.isTrailing(move)) return 'trailing'
    this.isTrailing = undefined
    if (still > FORGET_HOLD_MS && this.gripIsSure && !this.remote.turns) {
      this.gripIsSure = false
      this.remote = new RemoteCase(this.puzzle, this.remote.record, this.grip)
    }
    this.spin = still > SPIN_PAUSE_MS ? [move] : [...this.spin, move].slice(-SPIN)
    if (this.remote.turn(move)) {
      const { grip, isSure } = this.remote.gripAfter
      this.gripIsSure = isSure && ((this.gripIsSure && this.remote.grip === this.grip) || this.remote.showsHold)
      this.grip = grip
      this.likely = undefined
      this.isTrailing = (next) => throughGrip(next, this.grip)[0] === 'U'
      return 'solved'
    }
    if (!this.spun) return 'turned'
    this.isTrailing = (next) => next[0] === move[0]
    return move.endsWith("'") ? 'again' : 'next'
  }
}
