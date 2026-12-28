import type { KPattern, KPuzzle } from 'cubing/kpuzzle'
import { isCrossDone } from '../../../coaching/crossDrill'
import { readMade, type PairMade, type PairsStart, type PairsTry, type Turned } from '../../../coaching/pairsDrill'
import { openPairs, type OpenPair } from '../../../domain/openPairs'
import { TRAILING_MS } from '../../../device/screenCube'
import { GRIPS, STRAIGHT, throughGrip, type Grip } from './grips'
import type { Pose } from './pose'
import { FORGET_HOLD_MS } from './remoteRun'
import { Spin } from './spin'

/** One turn is a cube being picked up. */
const TRIED = 2
const PAIRS = 4
/** A hold that finished a cube is given up only for one that has this many pairs more. */
const MORE_THAN_CHANCE = 2
/** So often the cross has to come back before a hold is believed for a single pair. */
const BELIEVED = 2

export type PairsStep = 'next' | 'again' | 'look'
export type PairsEnd = { start: PairsStart; result: PairsTry; moves: string[]; shownAt: number }

/** The same turns, seen from one way to hold the cube. */
class Track {
  made: PairMade[] = []
  isWhole = true
  /** How often the cross came back whole. In the right hold that is after every insert, in a wrong one hardly ever. */
  returns = 0
  /** How many turns the finished pairs took. */
  private from = 0

  constructor(readonly grip: Grip, private position: KPattern, private open: OpenPair[]) {}

  /** A pair is in when the cross is whole again and fewer are open than before. Several can come in with the same turn, and only the first of them was chosen. */
  follow(turns: Turned[]) {
    this.position = this.position.applyMove(throughGrip(turns.at(-1)!.move, this.grip))
    const wasWhole = this.isWhole
    this.isWhole = isCrossDone(this.position)
    if (!this.isWhole) return
    if (!wasWhole) this.returns += 1
    const left = openPairs(this.position)
    const isIn = ({ slot }: OpenPair) => !left.some((pair) => pair.slot === slot)
    if (left.length >= this.open.length || left.some(({ slot }) => !this.open.some((pair) => pair.slot === slot))) return
    const arrived = this.open.filter(isIn).sort((one, other) => Number(other.isEasy) - Number(one.isEasy))
    const others = this.open.filter((pair) => !isIn(pair))
    const own = turns.slice(this.from).map(({ move, at }) => ({ move: throughGrip(move, this.grip), at }))
    const begunAt = turns[Math.max(0, this.from - 1)].at
    arrived.forEach((pair, index) => this.made.push(index ? readMade(pair, [], [], begunAt, this.from) : readMade(pair, others, own, begunAt, this.from)))
    this.open = left
    this.from = turns.length
  }
}

/**
 * Four pairs on the screen's cube, one after the other, and with each what else was open when it was begun.
 *
 * A cross and one pair can show up in a wrong hold by chance. So every hold is followed to the end. The one with the most
 * pairs is right, and on the way it is believed only when the cross came back in it as often as in the one before.
 */
export class PairsRun {
  start?: PairsStart
  private grip: Grip = STRAIGHT
  private isSure = false
  private tracks: Track[] = []
  private readonly spin = new Spin()
  private shownAt = 0
  private moves: Turned[] = []
  private isOver = false
  private overAt = Number.NEGATIVE_INFINITY
  private lastTurnAt = Number.NEGATIVE_INFINITY

  constructor(private readonly puzzle: KPuzzle, private readonly poseNow: () => Pose | undefined = () => undefined) {}

  private get pose() {
    const pose = this.poseNow()
    return pose?.isLive ? pose : undefined
  }

  private get track() { return this.tracks.find(({ grip }) => grip === this.grip) }
  private get tried() { return this.moves.length - this.spin.count }

  /** What the cube on the screen has done, as the hands make it. */
  get turned() { return this.turnedIn(this.grip) }
  get startedAt() { return this.isOver ? undefined : this.moves[0]?.at }

  show(start: PairsStart, at: number) {
    this.start = start
    this.shownAt = at
    this.moves = []
    this.isOver = false
    this.spin.reset()
    if (this.pose) {
      this.grip = this.pose.begin()
      this.isSure = this.pose.isSure
    }
    const position = this.puzzle.defaultPattern().applyAlg(start.setup)
    const open = openPairs(position)
    this.tracks = GRIPS.map((grip) => new Track(grip, position, open))
  }

  turn(move: string, at: number): { to?: PairsStep; end?: PairsEnd } {
    const still = at - this.lastTurnAt
    this.lastTurnAt = at
    if (!this.start || this.isOver) return {}
    // What follows the last pair at once still belongs to it.
    if (at - this.overAt < TRAILING_MS) {
      this.overAt = at
      return {}
    }
    if (!this.moves.length) {
      if (still > FORGET_HOLD_MS && !this.pose) this.isSure = false
      this.pose?.settle()
    }
    this.spin.add(move, still)
    this.moves.push({ move, at })
    for (const track of this.tracks) track.follow(this.moves)
    this.holdBest()
    if (this.track!.made.length === PAIRS) {
      this.isSure = true
      this.pose?.learn(this.grip)
      this.overAt = at
      return { to: 'next', end: this.end(true) }
    }
    const { asks } = this.spin
    if (!asks) return {}
    this.overAt = at
    const to = asks === 'again' && !this.tried ? 'look' : asks
    return { to, end: this.giveUp() }
  }

  /** Leaves the cube. It counts when it was tried, in the hold that tells most about it. The next cube needs better proof than that. */
  giveUp() {
    if (this.isOver || this.tried < TRIED) return undefined
    const most = Math.max(...this.tracks.map(({ made }) => made.length))
    const best = this.tracks.filter(({ made }) => made.length === most)
    const isBetter = best.length === 1 && most >= this.track!.made.length + this.proof
    return this.end(false, isBetter ? best[0] : this.track)
  }

  /** How many pairs more another hold has to show. */
  private get proof() { return this.isSure ? MORE_THAN_CHANCE : 1 }

  private turnedIn(grip: Grip) { return this.moves.map(({ move }) => throughGrip(move, grip)) }

  private holdBest() {
    const now = this.track!
    const all = this.tracks.find(({ made }) => made.length === PAIRS)
    if (all) this.grip = all.grip
    if (all || !this.tracks.some((track) => track.isWhole && track.made.length > 0)) return
    const likely = this.tracks.filter((track) => track !== now && track.isWhole && track.returns >= Math.max(BELIEVED, now.returns))
    const best = likely.reduce<Track | undefined>((most, track) => (track.made.length > (most?.made.length ?? 0) ? track : most), undefined)
    if (best && best.made.length >= now.made.length + this.proof) this.grip = best.grip
  }

  private end(isDone: boolean, { made, grip } = this.track!): PairsEnd {
    this.isOver = true
    const [first, last] = [this.moves[0].at, this.moves.at(-1)!.at]
    return { start: this.start!, moves: this.turnedIn(grip), shownAt: this.shownAt, result: { pairs: made, isDone, lookMs: first - this.shownAt, ms: last - first } }
  }
}
