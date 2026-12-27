import type { CubeEvent, CubeInputHandle, CubeInputSource } from './inputSource'
import { reconnectDecision, reconnectDelayMs, recordDrop } from './reconnect'

const LOOKING = 'Looking for your cube. Turn a side to wake it up.'
const GAVE_UP = 'Your cube did not come back. Turn a side and press Connect cube.'
const SEARCH_MS = 10 * 60_000
const LONGEST_WAIT_MS = 5000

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

export type LinkHost = {
  deliver(event: CubeEvent): void | Promise<void>
  /** A cube is there. `held` are its events so far, which wait until this is done. The answer is something to tell the solver. */
  arrived(cube: CubeInputHandle, held: CubeEvent[]): Promise<string | undefined>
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

  async disconnect() {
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
    if (event.type !== 'DISCONNECT') return this.host.deliver(event)
    const resume = this.handle?.resume
    this.handle = undefined
    this.latest += 1
    this.host.show({ handle: null, status: 'Cube disconnected' })
    await this.host.deliver(event)
    if (!resume) return
    this.drops = recordDrop(this.drops, Date.now())
    const { retry, status } = reconnectDecision(this.drops, true)
    if (retry) void this.search(resume, status, reconnectDelayMs(this.drops))
    else this.host.show({ status })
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
