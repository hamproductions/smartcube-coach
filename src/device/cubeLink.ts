import type { CubeEvent, CubeInputHandle, CubeInputSource } from './inputSource'
import { noteConnection } from './connectionLog'
import { dropStatus, reconnectDelayMs, recordDrop } from './reconnect'

const LOOKING = 'Looking for your cube. Turn a side to wake it up.'
export const RESTING = 'Your cube is resting. Touch the screen or turn it, and it comes back.'
const GAVE_UP = 'Your cube did not come back. Turn a side and press Connect cube.'
const SEARCH_MS = 10 * 60_000
const LONGEST_WAIT_MS = 5000
/**
 * Once the cube sleeps, its first turn brings it back within seconds. Until then it answers without having been turned, so it
 * is left alone first, a little longer each time it answered for nothing. A turn in such a pause is noticed at its end.
 */
export const REST_MS = { first: 15_000, longest: 60_000, proof: 10_000 }

const pause = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms) })
const visible = () => document.visibilityState === 'visible'
const untilVisible = (now: boolean) => new Promise<void>((resolve) => {
  const check = () => {
    if (visible() !== now) return
    document.removeEventListener('visibilitychange', check)
    resolve()
  }
  document.addEventListener('visibilitychange', check)
  check()
})

/** Milliseconds this page was in sight since the call. A phone in a pocket is not looking for anything. */
function sightClock() {
  let total = 0
  let since = visible() ? Date.now() : undefined
  const change = () => {
    if (since !== undefined) total += Date.now() - since
    since = visible() ? Date.now() : undefined
  }
  document.addEventListener('visibilitychange', change)
  return () => {
    change()
    document.removeEventListener('visibilitychange', change)
    return total
  }
}

/** Until the page comes into sight or somebody touches it, at the latest after `ms`. Answers whether somebody is there. */
const untilWanted = (ms: number) => new Promise<boolean>((resolve) => {
  const end = (isSomebody: boolean) => {
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', seen)
    window.removeEventListener('pointerdown', done, true)
    window.removeEventListener('keydown', done, true)
    resolve(isSomebody)
  }
  const done = () => end(true)
  const seen = () => { if (visible()) done() }
  const timer = setTimeout(() => end(!visible()), ms)
  document.addEventListener('visibilitychange', seen)
  window.addEventListener('pointerdown', done, true)
  window.addEventListener('keydown', done, true)
})

export type LinkHost = {
  deliver(event: CubeEvent): void | Promise<void>
  /** A cube is there. `held` are its events so far, which wait until this is done. The answer is something to tell the solver. */
  arrived(cube: CubeInputHandle, held: CubeEvent[]): Promise<string | undefined>
  /** Nobody hears the cube from now on. */
  lost(): void
  /** What is going on, for the log. */
  during(): string
  /** Whether the cube that just arrived had been turned while it was away. */
  wasTurned(): boolean
  show(state: { handle?: CubeInputHandle | null; status?: string; searching?: boolean }): void
}

/**
 * Owns the one connection. Every try has a number and only the newest one counts: a cube that answers
 * an older try is not listened to, so no turn is ever counted twice.
 */
export class CubeLink {
  handle?: CubeInputHandle
  private latest = 0
  /** The newest try, while it is still waiting for its cube. */
  private opening?: number
  private drops: number[] = []
  private late: CubeInputHandle[] = []
  private turnedAt = 0
  private missing?: { source: CubeInputSource; message: string }

  constructor(private readonly host: LinkHost) {}

  async connect(source: CubeInputSource, onStatus: (status: string) => void) {
    this.drops = []
    this.host.show({ searching: false })
    const attempt = this.open(source, onStatus)
    const mine = this.latest
    try {
      const cube = await attempt
      if (cube) this.missing = undefined
      return cube
    } catch (error) {
      if (this.missing && mine === this.latest) void this.search(this.missing.source, this.missing.message, 400)
      throw error
    }
  }

  /**
   * Lets the cube sleep. It is looked for again when it may have been turned: the first turn wakes it, and a cube that
   * comes back without one is let go again.
   */
  async rest() {
    const { handle } = this
    if (!handle?.resume) return
    this.close()
    const mine = this.latest
    const isAway = !visible()
    this.handle = undefined
    noteConnection('rested', this.host.during())
    this.host.lost()
    this.host.show({ handle: null, searching: false, status: RESTING })
    await handle.stop().catch(() => undefined)
    if (mine === this.latest) void this.waitForTurn(handle.resume, isAway)
  }

  /** `isAway`: the app was put away, so opening it again is all there is to wait for, also when that was before the cube had let go. */
  private async waitForTurn(source: CubeInputSource, isAway: boolean) {
    let mine = this.latest
    const over = () => mine !== this.latest
    this.missing = { source, message: RESTING }
    for (let quiet = isAway ? 0 : REST_MS.first; ; quiet = Math.min(REST_MS.longest, Math.max(REST_MS.first, quiet * 2))) {
      const isSomebodyThere = quiet === 0 || await untilWanted(quiet)
      let found: CubeInputHandle | undefined
      for (let wait = 400; !found; wait = Math.min(LONGEST_WAIT_MS, wait * 2)) {
        await untilVisible(true)
        if (over()) return
        const attempt = this.open(source, () => undefined).catch(() => undefined)
        mine = this.latest
        found = await attempt
        if (over()) return
        if (found) break
        this.host.show({ status: RESTING })
        await pause(wait)
        if (over()) return
      }
      this.missing = undefined
      const cameAt = Date.now()
      if (isSomebodyThere || this.host.wasTurned()) return
      await pause(REST_MS.proof)
      if (over() || this.turnedAt >= cameAt) return
      const { handle } = this
      if (!handle) return
      this.latest += 1
      mine = this.latest
      this.handle = undefined
      this.missing = { source, message: RESTING }
      noteConnection('rested', this.host.during())
      this.host.lost()
      this.host.show({ handle: null, status: RESTING })
      await handle.stop().catch(() => undefined)
      if (over()) return
    }
  }

  async disconnect() {
    if (this.handle) noteConnection('closed', this.host.during())
    this.close()
    const { handle } = this
    this.handle = undefined
    await handle?.stop().catch(() => undefined)
    this.host.show({ handle: null, searching: false, status: 'No cube connected' })
  }

  /** The app closes: stop looking, and leave no cube behind that nobody listens to. */
  close() {
    this.latest += 1
    this.opening = undefined
    this.missing = undefined
    this.release()
  }

  lookFor(source: CubeInputSource) {
    if (!this.handle) void this.search(source, LOOKING, 0)
  }

  private async open(source: CubeInputSource, onStatus: (status: string) => void): Promise<CubeInputHandle | undefined> {
    const mine = ++this.latest
    this.opening = mine
    const over = () => mine !== this.latest
    const held: CubeEvent[] = []
    let waiting = true
    const previous = this.handle
    this.handle = undefined
    await previous?.stop().catch(() => undefined)
    const next = await source.start((event) => {
      if (over()) return
      if (!waiting) return this.receive(event)
      held.push(event)
    }, (status) => { if (!over()) onStatus(status) }).catch((error: unknown) => {
      if (!over()) {
        this.opening = undefined
        this.release()
      }
      throw error
    })
    if (over()) {
      this.late.push(next)
      if (this.opening === undefined) this.release()
      return undefined
    }
    this.handle = next
    this.opening = undefined
    this.release()
    noteConnection('connected', this.host.during())
    this.host.show({ handle: next, status: `${next.name}, ${next.protocol}` })
    const message = await this.host.arrived(next, held).catch(() => undefined)
    if (over()) return undefined
    if (message) this.host.show({ status: message })
    while (held.length) await this.receive(held.shift()!)
    waiting = false
    return next
  }

  /** Lets go of cubes that answered too late. Stopping one that is also the current cube would cut the current one off. */
  private release() {
    for (const late of this.late.splice(0)) if (!late.deviceId || late.deviceId !== this.handle?.deviceId) void late.stop().catch(() => undefined)
  }

  private async receive(event: CubeEvent) {
    if (event.type === 'MOVE') this.turnedAt = Date.now()
    if (event.type !== 'DISCONNECT') return this.host.deliver(event)
    if (this.handle) noteConnection('dropped', this.host.during())
    const resume = this.handle?.resume
    this.handle = undefined
    this.latest += 1
    this.host.show({ handle: null, status: 'Cube disconnected' })
    await this.host.deliver(event)
    if (!resume) return
    this.drops = recordDrop(this.drops, Date.now())
    void this.search(resume, dropStatus(this.drops), reconnectDelayMs(this.drops))
  }

  private async search(source: CubeInputSource, message: string, firstWait: number) {
    this.missing = { source, message }
    let mine = ++this.latest
    const over = () => mine !== this.latest
    for (;;) {
      this.host.show({ searching: true, status: message })
      let left = SEARCH_MS
      for (let wait = firstWait; left > 0; wait = Math.min(LONGEST_WAIT_MS, Math.max(400, wait * 2))) {
        const seen = sightClock()
        await pause(wait)
        await untilVisible(true)
        if (over()) return void seen()
        const attempt = this.open(source, () => undefined).catch(() => undefined)
        mine = this.latest
        const found = await attempt
        left -= seen()
        if (over()) return
        if (found) {
          this.missing = undefined
          return this.host.show({ searching: false })
        }
        this.host.show({ status: message })
      }
      this.host.show({ searching: false, status: GAVE_UP })
      await untilVisible(false)
      await untilVisible(true)
      if (over()) return
    }
  }
}
