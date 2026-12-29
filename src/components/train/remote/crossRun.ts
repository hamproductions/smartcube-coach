import type { KPuzzle } from 'cubing/kpuzzle'
import { crossRecord, isCrossDone, edgesIn, pairsIn, readPair, readTry, type CrossStart, type CrossTry } from '../../../coaching/crossDrill'
import type { Pose } from './pose'
import { RemoteRun } from './remoteRun'

/** Nobody who has a plan stands still for this long. */
export const OUT_OF_PLAN_MS = 2500
/** After the cross everything is in sight, and looking for the pair may take its time. */
const PAIR_PATIENCE_MS = 10_000
/** One turn is a cube being picked up, not a cross that was tried. */
export const TRIED = 2

/** `look`: plan it. `turning`: covered. `pair`: the cross is in, everything is in sight and the clock runs on. `open`: the plan ran out or the answer was asked for, so everything can be seen and nothing counts. */
export type CrossPhase = 'look' | 'turning' | 'pair' | 'open'
export type CrossStep = 'next' | 'again' | 'before' | 'answer'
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
  isOver = false
  /** Shown again after it was tried, answered or asked for. A sheet over it or a stray turn is none of these. */
  private isRepeat = false
  private moves: Array<{ move: string; at: number }> = []
  /** The finished cross, while its first pair is being made. `at` is how many turns it took, `pairs` how many came in with it. */
  private cross?: { end?: CrossEnd; at: number; pairs: number }

  /** The first pair belongs to it. */
  isWithPair = false

  constructor(puzzle: KPuzzle, poseNow?: () => Pose | undefined) {
    this.hands = new RemoteRun(puzzle, poseNow)
  }

  /** The cross is in, so everything stays in sight. */
  get isCrossIn() { return this.cross !== undefined }
  get remote() { return this.start && this.hands.remote }
  get patienceMs() { return this.phase === 'pair' ? PAIR_PATIENCE_MS : OUT_OF_PLAN_MS }
  get startedAt() { return this.phase === 'turning' || this.phase === 'pair' ? this.moves[0]?.at : undefined }

  show(start: CrossStart | undefined, at: number, isAskedFor = false) {
    const isSame = start !== undefined && start === this.start
    this.isRepeat = isSame && (isAskedFor || this.isRepeat || this.isAnswered || this.isCrossIn || this.hands.tried >= TRIED)
    if (!isSame) this.isKnown = false
    else if (this.cross) this.isKnown = true
    this.start = start
    this.isOver = false
    this.cross = undefined
    this.phase = 'look'
    this.isAnswered = false
    this.moves = []
    this.shownAt = at
    this.hands.show(start && crossRecord(start))
  }

  /** The same cross once more after a gap in the connection, as if it had not been begun. */
  startOver(at: number) {
    const { isRepeat } = this
    this.show(this.start, at)
    this.isRepeat = isRepeat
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
    if (this.cross) return this.turnPair(move, at)
    const outcome = this.hands.turn(move, at)
    if (outcome === 'trailing') return {}
    if (this.phase === 'look') this.phase = 'turning'
    this.moves.push({ move, at })
    if (outcome === 'turned') return {}
    if (outcome === 'solved') {
      if (this.isWithPair && this.phase === 'turning') {
        this.cross = { end: this.end(true), at: this.moves.length, pairs: pairsIn(this.hands.remote!.position) }
        this.phase = 'pair'
        return {}
      }
      return this.finish(at, this.end(true))
    }
    const to = outcome === 'again' ? this.back : outcome
    return { to, end: this.giveUp() }
  }

  private turnPair(move: string, at: number): { to?: CrossStep; end?: CrossEnd } {
    const outcome = this.hands.goOn(move, at)
    this.moves.push({ move, at })
    const { position } = this.hands.remote!
    if (isCrossDone(position) && pairsIn(position) > this.cross!.pairs) return this.finish(at, this.endPair(true))
    return outcome === 'next' || outcome === 'again' ? { to: outcome, end: this.giveUp() } : {}
  }

  private finish(at: number, end: CrossEnd | undefined) {
    this.hands.endedBefore(at)
    this.isOver = true
    return { to: 'next' as const, end }
  }

  private endPair(isDone: boolean): CrossEnd | undefined {
    const { cross } = this
    if (this.phase !== 'pair' || !cross?.end) return undefined
    const moves = this.hands.remote!.turned
    const after = this.moves.slice(cross.at).map((entry, index) => ({ ...entry, move: moves[cross.at + index] ?? entry.move }))
    return { ...cross.end, moves, result: { ...cross.end.result, pair: readPair(after, this.moves[cross.at - 1].at, isDone) } }
  }

  /** Again. While it is untouched: the cross before, and once it has been shown again its answer. */
  get back(): CrossStep { return this.hands.isTried || this.isAnswered ? 'again' : this.isRepeat || this.isKnown ? 'answer' : 'before' }

  /** Leaves the cross. It counts when it was tried. */
  giveUp() {
    const end = this.isOver ? undefined : this.cross ? this.endPair(false) : this.hands.tried >= TRIED ? this.end(false) : undefined
    this.isOver ||= end !== undefined
    return end
  }

  /** Still for too long: uncovers it. A single turn is taken back instead. */
  stoodStill(at: number): CrossEnd | undefined {
    if (this.phase === 'pair' && !this.isOver) {
      const end = this.endPair(false)
      this.phase = 'open'
      return end
    }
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
    return { start: this.start, moves, shownAt: this.shownAt, result: { isWithPair: this.isWithPair, ...readTry(this.moves.map((entry, index) => ({ ...entry, move: moves[index] ?? entry.move })), { need: this.start.need, shownAt: this.shownAt, edges: isDone ? 4 : edgesIn(remote.position), isDone }) } }
  }
}
