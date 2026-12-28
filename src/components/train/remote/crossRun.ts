import type { KPuzzle } from 'cubing/kpuzzle'
import { crossRecord, edgesIn, readTry, type CrossStart, type CrossTry } from '../../../coaching/crossDrill'
import type { Pose } from './pose'
import { RemoteRun } from './remoteRun'

/** Nobody who has a plan stands still for this long. */
export const OUT_OF_PLAN_MS = 2500
/** One turn is a cube being picked up, not a cross that was tried. */
export const TRIED = 2

/** `look`: plan it. `turning`: covered. `open`: the plan ran out or the answer was asked for, so everything can be seen and nothing counts. */
export type CrossPhase = 'look' | 'turning' | 'open'
export type CrossEnd = { start: CrossStart; result: CrossTry; moves: string[]; shownAt: number }

/** One cross on the screen's cube. The cube is covered from the first turn on, so only what was planned gets done. */
export class CrossRun {
  phase: CrossPhase = 'look'
  start?: CrossStart
  /** The shortest way was asked for. */
  isAnswered = false
  private readonly hands: RemoteRun
  private shownAt = 0
  private moves: Array<{ move: string; at: number }> = []

  constructor(puzzle: KPuzzle, poseNow?: () => Pose | undefined) {
    this.hands = new RemoteRun(puzzle, poseNow)
  }

  get remote() { return this.start && this.hands.remote }
  get startedAt() { return this.phase === 'turning' ? this.moves[0]?.at : undefined }

  show(start: CrossStart | undefined, at: number) {
    this.start = start
    this.phase = 'look'
    this.isAnswered = false
    this.moves = []
    this.shownAt = at
    this.hands.show(start && crossRecord(start))
  }

  /** The same cross from its start, with the shortest way beside it. Asked again, it is covered again. */
  answer(at: number) {
    const isAnswered = !this.isAnswered
    this.show(this.start, at)
    this.isAnswered = isAnswered
    if (isAnswered) this.phase = 'open'
  }

  turn(move: string, at: number): { to?: 'next' | 'again'; end?: CrossEnd } {
    if (!this.start) return {}
    const outcome = this.hands.turn(move, at)
    if (outcome === 'trailing') return {}
    if (this.phase === 'look') this.phase = 'turning'
    this.moves.push({ move, at })
    if (outcome === 'turned') return {}
    if (outcome === 'solved') {
      this.hands.endedBefore(at)
      return { to: 'next', end: this.end(true) }
    }
    return { to: outcome, end: this.giveUp() }
  }

  /** Leaves the cross. It counts when it was tried. */
  giveUp() { return this.hands.isTried ? this.end(false) : undefined }

  /** Still for too long: uncovers it. A single turn is taken back instead. */
  stoodStill(at: number): CrossEnd | undefined {
    if (this.phase !== 'turning') return undefined
    if (this.moves.length < TRIED) {
      this.show(this.start, at)
      return undefined
    }
    const end = this.end(false)
    this.phase = 'open'
    return end
  }

  private end(isDone: boolean): CrossEnd | undefined {
    const remote = this.hands.remote
    if (this.phase !== 'turning' || !this.start || !remote) return undefined
    const moves = remote.turned
    return { start: this.start, moves, shownAt: this.shownAt, result: readTry(this.moves.map((entry, index) => ({ ...entry, move: moves[index] ?? entry.move })), { need: this.start.need, shownAt: this.shownAt, edges: isDone ? 4 : edgesIn(remote.position), isDone }) }
  }
}
