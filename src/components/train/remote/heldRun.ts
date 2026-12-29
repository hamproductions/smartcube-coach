import type { KPuzzle } from 'cubing/kpuzzle'
import type { HeldCase, HeldTry } from '../../../coaching/heldDrill'
import type { Quaternion } from '../../../domain/gyro'
import { ROUND_DEGREES, turnedRound } from '../../../domain/turnedRound'
import type { Pose } from './pose'
import { RemoteRun } from './remoteRun'

export type HeldEnd = { shown: HeldCase; result: HeldTry; moves: string[]; shownAt: number }

/** One pair on the screen's cube, and whether the whole cube was turned round for it. */
export class HeldRun {
  shown?: HeldCase
  startedAt?: number
  private readonly hands: RemoteRun
  /** How the cube lay when the pair came up, and at every turn since. Looking at the back between two turns is no harm. */
  private from?: Quaternion
  private at: Quaternion[] = []
  private pose?: Pose
  private shownAt = 0
  private isHelped = false

  constructor(puzzle: KPuzzle, private readonly poseNow: () => Pose | undefined) {
    this.hands = new RemoteRun(puzzle, poseNow)
  }

  get remote() { return this.hands.remote }

  show(shown: HeldCase, at: number, isHelped = false) {
    this.shown = shown
    this.isHelped = isHelped
    this.startedAt = undefined
    this.shownAt = at
    this.hands.show(shown.record)
    this.begin()
  }

  private begin() {
    this.pose = this.poseNow()
    this.from = this.pose?.lies
    this.at = []
  }

  /** The connection was gone since the pair came up. Nobody knows what was turned meanwhile, so the pair has to start over. */
  get isCut() { return this.shown !== undefined && this.pose !== this.poseNow() }

  /** The way is on the screen from now on. */
  help() { this.isHelped = true }

  turn(move: string, at: number): { to?: 'next' | 'again'; end?: HeldEnd } {
    const pose = this.poseNow()
    if (this.isCut) return {}
    // A cube that was put down may be taken up any way.
    const isTakenUp = this.startedAt === undefined && (pose?.pickedUpAt ?? 0) > this.shownAt
    if (isTakenUp) this.begin()
    // The pair came up before the gyroscope was heard.
    this.from ??= pose?.lay
    const outcome = this.hands.turn(move, at)
    if (outcome === 'trailing' || !this.shown) return {}
    this.startedAt ??= at
    if (pose?.lies) this.at.push(pose.lies)
    if (outcome === 'turned') return {}
    if (outcome === 'solved') return { end: this.end(true, at) }
    return { to: outcome, end: this.leave(at) }
  }

  /** Judged at the end, because only a solved pair shows for certain which side was on top. */
  private get isRound() {
    const { from, pose } = this
    return from !== undefined && pose !== undefined && this.at.some((lies) => Math.abs(turnedRound(from, lies, pose.top)) >= ROUND_DEGREES)
  }

  /** Leaves the case. It counts when more was turned than what asks for the next one. */
  leave(at: number) { return !this.isCut && this.hands.isTried && this.startedAt !== undefined ? this.end(false, at) : undefined }

  private end(success: boolean, at: number): HeldEnd | undefined {
    const { shown, startedAt } = this
    if (!shown || startedAt === undefined) return undefined
    this.startedAt = undefined
    return { shown, moves: [...this.hands.remote!.turned], shownAt: this.shownAt, result: { success, isRound: this.isRound, isHelped: this.isHelped, lookMs: startedAt - this.shownAt, ms: at - startedAt } }
  }
}
