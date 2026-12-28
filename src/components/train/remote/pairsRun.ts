import type { KPuzzle } from 'cubing/kpuzzle'
import { isCrossDone } from '../../../coaching/crossDrill'
import { openPairs, pairsRecord, readMade, type OpenPair, type PairMade, type PairsStart, type PairsTry, type Turned } from '../../../coaching/pairsDrill'
import type { Pose } from './pose'
import { RemoteRun } from './remoteRun'

/** One turn is a cube being picked up. */
const TRIED = 2
const PAIRS = 4

export type PairsEnd = { start: PairsStart; result: PairsTry; moves: string[]; shownAt: number }

/** Four pairs on the screen's cube, one after the other, and with each what else was open when it was begun. */
export class PairsRun {
  start?: PairsStart
  private readonly hands: RemoteRun
  private shownAt = 0
  private moves: Turned[] = []
  private made: PairMade[] = []
  private open: OpenPair[] = []
  /** How many turns the finished pairs took. */
  private from = 0
  private isOver = false

  constructor(puzzle: KPuzzle, poseNow?: () => Pose | undefined) {
    this.hands = new RemoteRun(puzzle, poseNow)
  }

  get remote() { return this.start && this.hands.remote }
  get startedAt() { return this.isOver ? undefined : this.moves[0]?.at }

  show(start: PairsStart, at: number) {
    this.start = start
    this.shownAt = at
    this.moves = []
    this.made = []
    this.from = 0
    this.isOver = false
    this.hands.show(pairsRecord(start))
    this.open = openPairs(this.hands.remote!.position)
  }

  turn(move: string, at: number): { to?: 'next' | 'again'; end?: PairsEnd } {
    if (!this.start || this.isOver) return {}
    const outcome = this.made.length ? this.hands.goOn(move, at) : this.hands.turn(move, at)
    if (outcome === 'trailing') return {}
    this.moves.push({ move, at })
    this.notePairs()
    if (this.made.length === PAIRS) {
      const end = this.end(true)
      this.hands.endedBefore(at)
      return { to: 'next', end }
    }
    return outcome === 'next' || outcome === 'again' ? { to: outcome, end: this.giveUp() } : {}
  }

  /** Leaves the cube. It counts when it was tried. */
  giveUp() { return !this.isOver && this.hands.tried >= TRIED ? this.end(false) : undefined }

  /** A pair is in when the cross is whole again and fewer are open than before. Two can come in with the same turn. */
  private notePairs() {
    const { position } = this.hands.remote!
    if (!isCrossDone(position)) return
    const left = openPairs(position)
    const arrived = this.open.filter(({ slot }) => !left.some((pair) => pair.slot === slot))
    if (left.length >= this.open.length || left.some(({ slot }) => !this.open.some((pair) => pair.slot === slot))) return
    const held = this.hands.remote!.turned
    const turns = this.moves.slice(this.from).map((entry, index) => ({ ...entry, move: held[this.from + index] ?? entry.move }))
    const begunAt = this.from ? this.moves[this.from - 1].at : this.moves[0].at
    arrived.forEach(({ slot }, index) => this.made.push(readMade(slot, this.open, index ? [] : turns, begunAt, this.from)))
    this.open = left
    this.from = this.moves.length
  }

  private end(isDone: boolean): PairsEnd {
    this.isOver = true
    const [first, last] = [this.moves[0].at, this.moves.at(-1)!.at]
    return { start: this.start!, moves: this.hands.remote!.turned, shownAt: this.shownAt, result: { pairs: this.made, isDone, lookMs: first - this.shownAt, ms: last - first } }
  }
}
