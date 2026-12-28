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
export type CrossStep = 'next' | 'again' | 'before'
export type CrossEnd = { start: CrossStart; result: CrossTry; moves: string[]; shownAt: number }

/** One cross on the screen's cube. The cube is covered from the first turn on, so only what was planned gets done. */
export class CrossRun {
  phase: CrossPhase = 'look'
  start?: CrossStart
  /** The shortest way was asked for. */
  isAnswered = false
  private readonly hands: RemoteRun
  private shownAt = 0
  /** Its answer has been seen, or it was solved before: whatever is turned now is no plan. */
  private isKnown = false
  private isOver = false
  private moves: Array<{ move: string; at: number }> = []

  constructor(puzzle: KPuzzle, poseNow?: () => Pose | undefined) {
    this.hands = new RemoteRun(puzzle, poseNow)
  }

  get remote() { return this.start && this.hands.remote }
  get startedAt() { return this.phase === 'turning' ? this.moves[0]?.at : undefined }

  show(start: CrossStart | undefined, at: number) {
    if (start !== this.start) this.isKnown = false
    this.start = start
    this.isOver = false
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
    this.isKnown = true
    if (isAnswered) this.phase = 'open'
  }

  /** A cross that was solved, shown once more. */
  showSolved(start: CrossStart, at: number) {
    this.show(start, at)
    this.isKnown = true
  }

  turn(move: string, at: number): { to?: CrossStep; end?: CrossEnd } {
    if (!this.start || this.isOver) return {}
    const outcome = this.hands.turn(move, at)
    if (outcome === 'trailing') return {}
    if (this.phase === 'look') this.phase = 'turning'
    this.moves.push({ move, at })
    if (outcome === 'turned') return {}
    if (outcome === 'solved') {
      this.hands.endedBefore(at)
      this.isOver = true
      return { to: 'next', end: this.end(true) }
    }
    return { to: outcome === 'again' ? this.back : outcome, end: this.giveUp() }
  }

  /** Again, or the cross before while this one has not been touched. */
  get back(): CrossStep { return this.hands.isTried || this.isKnown ? 'again' : 'before' }

  /** Leaves the cross. It counts when it was tried. */
  giveUp() { return this.hands.tried >= TRIED ? this.end(false) : undefined }

  /** Still for too long: uncovers it. A single turn is taken back instead. */
  stoodStill(at: number): CrossEnd | undefined {
    if (this.phase !== 'turning' || this.isOver) return undefined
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
    if (this.phase !== 'turning' || this.isKnown || !this.start || !remote) return undefined
    const moves = remote.turned
    return { start: this.start, moves, shownAt: this.shownAt, result: readTry(this.moves.map((entry, index) => ({ ...entry, move: moves[index] ?? entry.move })), { need: this.start.need, shownAt: this.shownAt, edges: isDone ? 4 : edgesIn(remote.position), isDone }) }
  }
}
