import type { KPattern } from 'cubing/kpuzzle'
import type { CaptureSession } from './capture'
import { isSolvedPattern } from '../domain/scramble'
import { turnsBetween, type CubeMemory } from './cubeMemory'
import type { CubeEvent, CubeInputHandle } from './inputSource'

export const SOLVE_LOST = 'Your cube was disconnected for too long, so that solve does not count. Here is a new scramble that starts from your cube as it is now.'
export const CONTACT_LOST = 'Your cube lost its connection for a moment.'
export const KEPT_AS_DNF = 'Your cube lost its connection at the end of that solve. The time is unknown, so it is saved as a DNF.'
export const timeUnsure = (seconds: number) => `${CONTACT_LOST} This time may be up to ${seconds} ${seconds === 1 ? 'second' : 'seconds'} too long.`
export const TURNED_AWAY = 'Your cube was turned while it was disconnected. Here is a new scramble that starts from your cube as it is now.'
export const PLACE_LOST = 'The app has lost track of your cube. Solve it, then turn D four times.'

const FEW_TURNS = 3
/** A time that is unsure by more than this is no time. */
const SHORT_GAP_MS = 15_000
const REPORT_MS = 4000
const ASK_AGAIN_MS = 1000

const pause = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms) })

export type AppCube = {
  tracked(): KPattern | null
  capture(): CaptureSession
  adopt(pattern: KPattern): void
  reset(): Promise<void> | undefined
  newScramble(): Promise<unknown>
  isDrilling(): boolean
  movedInDrill(): void
}

/** Brings the app to where a cube is that comes back after a gap. */
export class CatchUp {
  agrees = false
  /** Whether the last cube to arrive had been turned while nobody was listening. */
  wasTurned = false
  private lostAt?: number

  constructor(private readonly memory: CubeMemory, private readonly app: AppCube) {}

  lose() {
    this.lostAt ??= performance.now()
  }

  /** Answers with what the solver has to know, if anything. */
  async arrived(cube: CubeInputHandle, held: CubeEvent[]): Promise<string | undefined> {
    if (cube.provenance !== 'cube') return undefined
    const { lostAt } = this
    const wasLost = lostAt !== undefined
    this.lostAt = undefined
    this.wasTurned = false
    const where = cube.capabilities.facelets && this.memory.knows(cube.name) ? await this.whereIs(cube, held) : undefined
    this.memory.begin(cube.name)
    this.agrees = where !== undefined
    if (where) return this.moveTo(where, lostAt)
    if (!wasLost) return undefined
    await this.app.reset()
    await this.app.newScramble()
    return PLACE_LOST
  }

  private async whereIs(cube: CubeInputHandle, held: CubeEvent[]) {
    const until = Date.now() + REPORT_MS
    for (let ask = 0; Date.now() < until; await pause(20)) {
      if (Date.now() >= ask) {
        ask = Date.now() + ASK_AGAIN_MS
        await cube.requestState().catch(() => undefined)
      }
      const at = held.findIndex((event) => event.type === 'FACELETS')
      const report = held[at]
      if (report?.type !== 'FACELETS') continue
      return this.memory.whereNow(cube.name, report.facelets, held.slice(0, at).flatMap((event) => (event.type === 'MOVE' ? [event.move] : [])))
    }
    return undefined
  }

  /** A gap while the app was open is worth a word. A cube found when the app opens is simply where it is. */
  private async moveTo(where: KPattern, lostAt: number | undefined): Promise<string | undefined> {
    const from = this.app.tracked()
    const turns = from ? await turnsBetween(from, where) : undefined
    if (turns && !turns.length) return undefined
    this.wasTurned = true
    this.app.adopt(where)
    if (this.app.isDrilling()) {
      this.app.movedInDrill()
      return undefined
    }
    const capture = this.app.capture()
    const { status } = capture.snapshot
    const gap = lostAt === undefined ? Infinity : performance.now() - lostAt
    let left = turns
    if (status === 'scrambling' && turns) {
      const ahead = capture.scrambleTurnsTo(where) ?? (turns.length <= FEW_TURNS ? turns : undefined)
      left = ahead && await finishScramble(capture, ahead)
      if (left && !left.length) return undefined
    }
    const isSolving = capture.snapshot.status === 'solving'
    if ((isSolving || ['ready', 'inspection'].includes(capture.snapshot.status)) && left?.length && (isSolving || gap <= SHORT_GAP_MS)) {
      const isOver = await isSolvedPattern(where)
      await capture.takeMissed(left, gap, isOver && gap > SHORT_GAP_MS)
      if (isSolving && !isOver) return undefined
      return gap > SHORT_GAP_MS ? KEPT_AS_DNF : timeUnsure(Math.ceil(gap / 1000))
    }
    const wasSolving = ['ready', 'inspection', 'solving'].includes(status) || ['solving', 'ready'].includes(capture.snapshot.status)
    await this.app.newScramble()
    if (wasSolving) return SOLVE_LOST
    return lostAt !== undefined ? TURNED_AWAY : undefined
  }
}

/** Missed turns of the scramble count. Answers with those that came after it, or nothing when they do not follow it. */
async function finishScramble(capture: CaptureSession, turns: string[]) {
  for (const [index, turn] of turns.entries()) {
    if (capture.snapshot.status !== 'scrambling') return turns.slice(index)
    await capture.handleMove(turn, null, performance.now())
  }
  return capture.snapshot.offTrack ? undefined : []
}
