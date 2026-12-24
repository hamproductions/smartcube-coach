import type { CubeEvent } from '../../device/inputSource'
import type { CompletedCapture } from '../../device/capture'
import type { RecordedSolve } from '../../device/recordCapture'
import { buildSolvePayload, type CaptureInfo, type Provenance, type SolveSummary } from './solvePayload'
import { currentCoachSessionId, readSessionJournal, writeSessionJournal } from './sessionJournal'

export type CoachSessionStatus = {
  sessionId: string
  savedSolves: number
  unsaved: number
  eventsTotal: number
  eventsSaved: number
  analysisPending: number
  lastError?: string
  analysisError?: string
  lastSolve?: SolveSummary
}

type Job = { key: string; path: string; body: unknown; kind: 'meta' | 'events' | 'capture' | 'solve'; count: number }
type Transport = (sessionId: string, path: string, body: unknown) => Promise<void>
type Span = { start: number; provenance: Provenance }
type Journal = {
  queue: Job[]
  buffer: Array<{ t: number; event: CubeEvent }>
  bufferStart: number
  total: number
  base?: number
  boundary: number
  provenance: Provenance
  spans: Span[]
  device: { name: string; mac: string; protocol: string }
  capabilities: Record<string, boolean>
  state: CoachSessionStatus
  startedAt: number
}

const EVENT_CHUNK = 500
const EVENT_FLUSH_MS = 2000
const RETRY_MIN_MS = 1000
const RETRY_MAX_MS = 10_000
const PERSIST_DEBOUNCE_MS = 250

export function isCoachSessionRequested(search = globalThis.location?.search ?? '') {
  return new URLSearchParams(search).get('coachSession') === '1'
}

export function provenanceOfSource(sourceId: string, search = globalThis.location?.search ?? ''): Provenance {
  if (sourceId === 'session') return 'replay'
  if (sourceId === 'scripted' || sourceId === 'simulator') return 'simulator'
  return new URLSearchParams(search).get('replayCube') ? 'replay' : 'cube'
}

export function newCoachSessionId(now = new Date()) {
  const stamp = now.toISOString().slice(0, 19).replaceAll(/[-:]/g, '').replace('T', '-')
  return `${stamp}-${Math.random().toString(36).slice(2, 6)}`
}

export const httpTransport: Transport = async (sessionId, path, body) => {
  let response: Response
  try {
    response = await fetch(`/api/coach-session/${sessionId}/${path}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Coach-Session': '1' },
      body: JSON.stringify(body)
    })
  } catch {
    throw new Error('Coach server unreachable')
  }
  if (response.ok) return
  const detail = await response.json().then((json: { error?: string }) => json.error, () => undefined)
  throw new Error(`Save failed (${response.status})${detail ? `: ${detail}` : ''}`)
}

/**
 * Mirrors a live cube session to disk through the local server: every decoded packet, and per
 * solve the capture, its stages and a coaching summary. Jobs are whole-file idempotent writes
 * keyed by id, kept in memory until the server confirms them and retried with backoff, so a
 * failed save is never dropped and never silent.
 */
export class CoachSessionSink {
  private queue: Job[] = []
  private buffer: Array<{ t: number; event: CubeEvent }> = []
  private bufferStart = 0
  private total = 0
  private base?: number
  private flushTimer?: ReturnType<typeof setTimeout>
  private retryTimer?: ReturnType<typeof setTimeout>
  private working = false
  private delay = RETRY_MIN_MS
  private boundary = 0
  private provenance: Provenance = 'cube'
  private spans: Span[] = [{ start: 0, provenance: 'cube' }]
  private captures = new Map<number, CaptureInfo>()
  private pendingAnalysis = new Set<string>()
  private device = { name: '', mac: '', protocol: '' }
  private capabilities: Record<string, boolean> = {}
  private listeners = new Set<() => void>()
  private state: CoachSessionStatus
  private ready = false
  private deferred: Array<() => void> = []
  private dirty = false
  private writing?: Promise<void>
  private persistTimer?: ReturnType<typeof setTimeout>
  private readonly restored: Promise<void>

  constructor(readonly sessionId = currentCoachSessionId(newCoachSessionId), private readonly transport: Transport = httpTransport, private startedAt = Date.now()) {
    this.state = { sessionId, savedSolves: 0, unsaved: 1, eventsTotal: 0, eventsSaved: 0, analysisPending: 0 }
    this.restored = this.restore()
  }

  get status() { return this.state }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  identify(device: { name: string; mac: string; protocol: string }, capabilities: Record<string, boolean>) {
    if (!this.ready) { this.deferred.push(() => this.identify(device, capabilities)); return }
    this.device = device
    this.capabilities = capabilities
    this.enqueueMeta()
  }

  setProvenance(provenance: Provenance) {
    if (!this.ready) { this.deferred.push(() => this.setProvenance(provenance)); return }
    if (provenance === this.provenance) return
    this.flushEvents()
    this.provenance = provenance
    this.spans.push({ start: this.total, provenance })
    this.enqueueMeta()
  }

  getProvenance() { return this.provenance }

  recordEvent(event: CubeEvent, at = Date.now()) {
    if (!this.ready) { this.deferred.push(() => this.recordEvent(event, at)); return }
    this.base ??= at
    this.buffer.push({ t: at - this.base, event })
    this.total += 1
    this.patch({ eventsTotal: this.total })
    if (this.buffer.length >= EVENT_CHUNK) this.flushEvents()
    else this.flushTimer ??= setTimeout(() => this.flushEvents(), EVENT_FLUSH_MS)
  }

  /** The raw capture is queued and journaled before any analysis or re-arming happens. */
  async recordCapture(completed: CompletedCapture) {
    await this.restored
    this.flushEvents()
    const range = { start: this.boundary, end: this.total }
    this.boundary = this.total
    const info: CaptureInfo = {
      captureId: `c${Math.round(completed.endedAt)}`,
      range,
      provenance: this.provenanceOf(range),
      routed: completed.route !== undefined
    }
    this.captures.set(completed.endedAt, info)
    this.pendingAnalysis.add(info.captureId)
    this.enqueue({
      key: `capture:${info.captureId}`,
      kind: 'capture',
      path: `captures/${info.captureId}`,
      count: 0,
      body: {
        format: 'smartcube-coach-capture',
        version: 1,
        sessionId: this.sessionId,
        ...info,
        scramble: completed.scramble,
        startAlg: completed.startAlg,
        route: completed.route,
        moves: completed.moves,
        moveEvents: completed.events,
        startedAt: completed.startedAt,
        endedAt: completed.endedAt,
        penalty: completed.penalty,
        deviceName: completed.deviceName
      }
    })
    await this.persisted()
    return info.captureId
  }

  recordSolve(recorded: RecordedSolve) {
    if (!this.ready) { this.deferred.push(() => this.recordSolve(recorded)); return }
    const info = this.captures.get(recorded.completed.endedAt)
    this.captures.delete(recorded.completed.endedAt)
    if (info) this.pendingAnalysis.delete(info.captureId)
    const payload = buildSolvePayload(this.sessionId, recorded, info)
    this.enqueue({ key: `solve:${recorded.record.id}`, kind: 'solve', path: `solves/${recorded.record.id}`, body: payload, count: 1 })
    this.patch({ lastSolve: payload.summary, analysisError: undefined })
  }

  analysisFailed(captureId: string | undefined, error: unknown) {
    if (captureId) this.pendingAnalysis.delete(captureId)
    this.patch({ analysisError: `Analysis failed for ${captureId ?? 'a solve'}: ${error instanceof Error ? error.message : String(error)}` })
  }

  retryNow() {
    clearTimeout(this.retryTimer)
    this.retryTimer = undefined
    this.delay = RETRY_MIN_MS
    void this.work()
  }

  private enqueueMeta() {
    this.enqueue({
      key: 'meta',
      kind: 'meta',
      path: 'meta',
      count: 0,
      body: {
        format: 'smartcube-coach-session-meta',
        version: 1,
        startedAt: this.startedAt,
        startedAtIso: new Date(this.startedAt).toISOString(),
        device: this.device,
        capabilities: this.capabilities,
        provenance: this.provenance,
        userAgent: globalThis.navigator?.userAgent
      }
    })
  }

  private flushEvents() {
    clearTimeout(this.flushTimer)
    this.flushTimer = undefined
    if (this.buffer.length === 0) return
    const events = this.buffer
    const start = this.bufferStart
    this.buffer = []
    this.bufferStart += events.length
    this.enqueue({ key: `events:${start}`, kind: 'events', path: `events/${start}`, body: { events, provenance: this.provenanceOf({ start, end: start + events.length }) }, count: events.length })
  }

  private enqueue(job: Job) {
    const existing = this.queue.findIndex((queued) => queued.key === job.key)
    if (existing >= 0) this.queue[existing] = job
    else this.queue.push(job)
    this.patch({ unsaved: this.queue.length })
    void this.work()
  }

  private async work() {
    if (!this.ready || this.working || this.retryTimer) return
    this.working = true
    try {
      while (this.queue.length > 0) {
        const job = this.queue[0]
        try {
          await this.transport(this.sessionId, job.path, job.body)
        } catch (error) {
          this.patch({ lastError: error instanceof Error ? error.message : 'Save failed' })
          this.retryTimer = setTimeout(() => {
            this.retryTimer = undefined
            this.delay = Math.min(this.delay * 2, RETRY_MAX_MS)
            void this.work()
          }, this.delay)
          return
        }
        if (this.queue[0] === job) this.queue.shift()
        else this.queue = this.queue.filter((queued) => queued !== job)
        this.delay = RETRY_MIN_MS
        this.patch({
          unsaved: this.queue.length,
          lastError: undefined,
          savedSolves: this.state.savedSolves + (job.kind === 'solve' ? 1 : 0),
          eventsSaved: this.state.eventsSaved + (job.kind === 'events' ? job.count : 0)
        })
      }
    } finally {
      this.working = false
    }
  }

  private patch(change: Partial<CoachSessionStatus>) {
    this.state = {
      ...this.state,
      ...change,
      unsaved: this.queue.length + (this.buffer.length > 0 ? 1 : 0) + this.pendingAnalysis.size,
      analysisPending: this.pendingAnalysis.size
    }
    this.schedulePersist()
    for (const listener of this.listeners) listener()
  }

  private async restore() {
    try {
      const saved = await readSessionJournal<Journal>(this.sessionId)
      if (saved) {
        this.queue = saved.queue
        this.buffer = saved.buffer
        this.bufferStart = saved.bufferStart
        this.total = saved.total
        this.base = saved.base
        this.boundary = saved.boundary
        this.provenance = saved.provenance ?? 'cube'
        this.spans = saved.spans ?? [{ start: 0, provenance: this.provenance }]
        this.device = saved.device
        this.capabilities = saved.capabilities
        this.state = { ...saved.state, analysisError: undefined }
        this.startedAt = saved.startedAt
      }
    } catch (error) {
      this.state = { ...this.state, lastError: `Local journal unavailable: ${error instanceof Error ? error.message : String(error)}` }
    }
    this.ready = true
    this.enqueueMeta()
    this.flushEvents()
    for (const action of this.deferred.splice(0)) action()
    void this.work()
  }

  private provenanceOf(range: { start: number; end: number }): Provenance | 'mixed' {
    const kinds = new Set<Provenance>()
    this.spans.forEach((span, index) => {
      const next = this.spans[index + 1]?.start ?? Infinity
      if (span.start < range.end && next > range.start) kinds.add(span.provenance)
    })
    if (kinds.size === 0) return this.provenance
    return kinds.size === 1 ? [...kinds][0] : 'mixed'
  }

  private schedulePersist() {
    if (!this.ready || this.persistTimer) return
    this.persistTimer = setTimeout(() => { this.persistTimer = undefined; this.persist() }, PERSIST_DEBOUNCE_MS)
  }

  private persisted() {
    clearTimeout(this.persistTimer)
    this.persistTimer = undefined
    this.persist()
    return this.writing ?? Promise.resolve()
  }

  private persist() {
    if (!this.ready) return
    this.dirty = true
    this.writing ??= this.drainJournal()
  }

  private async drainJournal() {
    try {
      while (this.dirty) {
        this.dirty = false
        const saved: Journal = structuredClone({
          queue: this.queue, buffer: this.buffer, bufferStart: this.bufferStart,
          total: this.total, base: this.base, boundary: this.boundary,
          provenance: this.provenance, spans: this.spans, device: this.device,
          capabilities: this.capabilities, state: this.state, startedAt: this.startedAt
        })
        await writeSessionJournal(this.sessionId, saved).catch((error) => {
          this.state = { ...this.state, lastError: `Local journal unavailable: ${error instanceof Error ? error.message : String(error)}` }
          for (const listener of this.listeners) listener()
        })
      }
    } finally {
      this.writing = undefined
    }
  }
}

let shared: CoachSessionSink | null | undefined

/** The one sink for this page load, or null when the page was not opened in coach-session mode. */
export function sharedCoachSession() {
  if (shared === undefined) shared = isCoachSessionRequested() ? new CoachSessionSink() : null
  return shared
}
