import type { KPattern } from 'cubing/kpuzzle'
import type { CaptureSession } from './capture'
import { turnsBetween, type CubeMemory } from './cubeMemory'
import type { CubeEvent, CubeInputHandle } from './inputSource'

export const SOLVE_LOST = 'Contact was lost during that solve, so it does not count. Here is a new scramble from where your cube is.'
export const TURNED_AWAY = 'Your cube was turned while it was away. Here is a new scramble from where it is.'
export const PLACE_LOST = 'The app does not know where your cube is any more. Solve it, then press Reset cube.'

const FEW_TURNS = 3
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
  contactLost = false
  agrees = false

  constructor(private readonly memory: CubeMemory, private readonly app: AppCube) {}

  /** Answers with what the solver has to know, if anything. */
  async arrived(cube: CubeInputHandle, held: CubeEvent[]): Promise<string | undefined> {
    if (cube.provenance !== 'cube') return undefined
    const wasLost = this.contactLost
    this.contactLost = false
    const where = cube.capabilities.facelets && this.memory.knows(cube.name) ? await this.whereIs(cube, held) : undefined
    this.memory.begin(cube.name)
    this.agrees = where !== undefined
    if (where) return this.moveTo(where, wasLost)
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
  private async moveTo(where: KPattern, wasLost: boolean): Promise<string | undefined> {
    const from = this.app.tracked()
    const turns = from ? await turnsBetween(from, where) : undefined
    if (turns && !turns.length) return undefined
    this.app.adopt(where)
    if (this.app.isDrilling()) {
      this.app.movedInDrill()
      return undefined
    }
    const capture = this.app.capture()
    const { status } = capture.snapshot
    if (status === 'scrambling' && turns && wasLost && turns.length <= FEW_TURNS && await finishScramble(capture, turns)) return undefined
    const wasSolving = ['ready', 'inspection', 'solving'].includes(status) || ['solving', 'ready'].includes(capture.snapshot.status)
    await this.app.newScramble()
    if (wasSolving) return SOLVE_LOST
    return wasLost ? TURNED_AWAY : undefined
  }
}

/** Missed turns of the scramble count. Missed turns of a solve do not: nobody knows when they were made. */
async function finishScramble(capture: CaptureSession, turns: string[]) {
  for (const turn of turns) {
    if (capture.snapshot.status !== 'scrambling') return false
    await capture.handleMove(turn, null, performance.now())
  }
  return !capture.snapshot.offTrack
}
