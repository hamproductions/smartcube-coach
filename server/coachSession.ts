import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const MAX_BODY_BYTES = 8 * 1024 * 1024
const MAX_EVENTS_PER_CHUNK = 5000
const ID = /^[A-Za-z0-9_-]{1,64}$/
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1'])
const LOOPBACK_PEERS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

export const COACH_SESSIONS_PREFIX = '/api/coach-session/'

export const defaultCoachSessionsRoot = () =>
  Bun.env.COACH_SESSIONS_DIR ?? new URL('../data/coaching-sessions/', import.meta.url).pathname

const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

const hostnameOf = (value: string) => {
  try { return new URL(value.includes('://') ? value : `http://${value}`).hostname } catch { return '' }
}

export function isLocalRequest(request: Request, peer: string | undefined) {
  if (peer !== undefined && !LOOPBACK_PEERS.has(peer)) return false
  if (!LOOPBACK_HOSTS.has(hostnameOf(request.headers.get('host') ?? ''))) return false
  const origin = request.headers.get('origin')
  return origin === null || LOOPBACK_HOSTS.has(hostnameOf(origin))
}

async function writeJsonAtomic(path: string, value: unknown) {
  const temporary = `${path}.${process.pid}.${crypto.randomUUID()}.tmp`
  await writeFile(temporary, JSON.stringify(value))
  await rename(temporary, path)
}

async function readJsonBody(request: Request) {
  if (!(request.headers.get('content-type') ?? '').startsWith('application/json')) throw new HttpError(415, 'JSON body required')
  const declared = Number(request.headers.get('content-length') ?? 0)
  if (declared > MAX_BODY_BYTES) throw new HttpError(413, 'Body too large')
  const text = await request.text()
  if (text.length > MAX_BODY_BYTES) throw new HttpError(413, 'Body too large')
  try {
    const parsed = JSON.parse(text)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error()
    return parsed as Record<string, unknown>
  } catch {
    throw new HttpError(400, 'Invalid JSON')
  }
}

class HttpError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

const requireId = (value: string | undefined, label: string) => {
  if (!value || !ID.test(value)) throw new HttpError(400, `Invalid ${label}`)
  return value
}

async function listJson(directory: string) {
  try { return (await readdir(directory)).filter((name) => name.endsWith('.json')).sort() } catch { return [] }
}

async function readJsonFile<T>(path: string) {
  return JSON.parse(await readFile(path, 'utf8')) as T
}

async function rebuildSummary(sessionDirectory: string) {
  const summaries: Array<{ startedAt?: number; captureId?: string }> = []
  for (const name of await listJson(join(sessionDirectory, 'solves'))) {
    const solve = await readJsonFile<{ summary?: { startedAt?: number; captureId?: string } }>(join(sessionDirectory, 'solves', name))
    if (solve.summary) summaries.push(solve.summary)
  }
  summaries.sort((left, right) => (left.startedAt ?? 0) - (right.startedAt ?? 0))
  const analysed = new Set(summaries.map((summary) => summary.captureId))
  const unanalysedCaptures: string[] = []
  for (const name of await listJson(join(sessionDirectory, 'captures'))) {
    const captureId = name.slice(0, -'.json'.length)
    if (!analysed.has(captureId)) unanalysedCaptures.push(captureId)
  }
  await writeJsonAtomic(join(sessionDirectory, 'summary.json'), { solves: summaries, unanalysedCaptures })
}

async function assembleReplay(sessionDirectory: string, id: string) {
  let captureId = id
  try {
    captureId = (await readJsonFile<{ captureId?: string }>(join(sessionDirectory, 'solves', `${id}.json`))).captureId ?? id
  } catch {
    captureId = id
  }
  if (!ID.test(captureId)) throw new HttpError(404, 'Unknown capture')
  const capture = await readJsonFile<{
    scramble: string
    routed: boolean
    provenance: string
    range: { start: number; end: number }
  }>(join(sessionDirectory, 'captures', `${captureId}.json`)).catch(() => { throw new HttpError(404, 'Unknown capture') })
  if (capture.routed) throw new HttpError(409, 'Routed capture starts from a non-solved pattern; replay from solved cannot reproduce it')
  const expected = capture.range.end - capture.range.start
  if (!(expected > 0)) throw new HttpError(409, 'Capture has no stored packet range')

  const meta = await readJsonFile<Record<string, unknown>>(join(sessionDirectory, 'meta.json'))
  const events = new Map<number, { t: number; event: unknown }>()
  for (const name of await listJson(join(sessionDirectory, 'events'))) {
    const chunk = await readJsonFile<{ start: number; events: Array<{ t: number; event: unknown }> }>(join(sessionDirectory, 'events', name))
    chunk.events.forEach((entry, offset) => {
      const index = chunk.start + offset
      if (index >= capture.range.start && index < capture.range.end) events.set(index, entry)
    })
  }
  if (events.size !== expected) throw new HttpError(409, `Stored packets cover ${events.size} of ${expected} for this capture`)
  const ordered = [...events].sort(([left], [right]) => left - right).map(([, entry]) => entry)
  const base = ordered[0].t
  return {
    format: 'smartcube-coach-session',
    version: 1,
    recordedAt: typeof meta.startedAtIso === 'string' ? meta.startedAtIso : new Date().toISOString(),
    device: meta.device ?? { name: '', mac: '', protocol: '' },
    scramble: capture.scramble,
    capabilities: meta.capabilities ?? {},
    diagnostics: [`coach session ${meta.sessionId}, capture ${captureId}, source ${capture.provenance}, packets ${capture.range.start}-${capture.range.end}`],
    events: ordered.map((entry) => ({ ...entry, t: entry.t - base }))
  }
}

/**
 * Local-only durable capture for a hands-free coaching session. Writes are confined to
 * `<root>/<sessionId>/` under fixed file names derived from validated ids; the caller never
 * supplies a path. Every write is a whole-file atomic replace keyed by id, so a retried
 * request leaves the same bytes behind.
 */
export async function handleCoachSession(request: Request, peer: string | undefined, root = defaultCoachSessionsRoot()) {
  if (!isLocalRequest(request, peer)) return reply({ error: 'Local requests only' }, 403)
  if (request.method !== 'GET' && request.headers.get('x-coach-session') !== '1') return reply({ error: 'Missing coach session header' }, 403)

  const segments = new URL(request.url).pathname.slice(COACH_SESSIONS_PREFIX.length).split('/')
  const [sessionId, kind, itemId] = segments

  try {
    requireId(sessionId, 'session id')
    const sessionDirectory = join(root, sessionId)

    if (request.method === 'GET' && kind === 'replay' && itemId) {
      return reply(await assembleReplay(sessionDirectory, requireId(itemId, 'solve id')))
    }

    if (request.method !== 'PUT') return reply({ error: 'Method not allowed' }, 405)
    const body = await readJsonBody(request)

    if (kind === 'meta' && !itemId) {
      await mkdir(sessionDirectory, { recursive: true })
      await writeJsonAtomic(join(sessionDirectory, 'meta.json'), { ...body, sessionId })
      return reply({ saved: 'meta' })
    }

    if (kind === 'events' && itemId) {
      const start = Number(itemId)
      if (!Number.isSafeInteger(start) || start < 0) throw new HttpError(400, 'Invalid chunk start')
      if (!Array.isArray(body.events) || body.events.length > MAX_EVENTS_PER_CHUNK) throw new HttpError(400, 'Invalid events')
      await mkdir(join(sessionDirectory, 'events'), { recursive: true })
      await writeJsonAtomic(join(sessionDirectory, 'events', `${String(start).padStart(9, '0')}.json`), { start, provenance: body.provenance, events: body.events })
      return reply({ saved: 'events', start, count: body.events.length })
    }

    if (kind === 'captures' && itemId) {
      await mkdir(join(sessionDirectory, 'captures'), { recursive: true })
      await writeJsonAtomic(join(sessionDirectory, 'captures', `${requireId(itemId, 'capture id')}.json`), body)
      await rebuildSummary(sessionDirectory)
      return reply({ saved: 'capture', captureId: itemId })
    }

    if (kind === 'solves' && itemId) {
      const solveId = requireId(itemId, 'solve id')
      await mkdir(join(sessionDirectory, 'solves'), { recursive: true })
      await writeJsonAtomic(join(sessionDirectory, 'solves', `${solveId}.json`), body)
      await rebuildSummary(sessionDirectory)
      return reply({ saved: 'solve', solveId })
    }

    return reply({ error: 'Not found' }, 404)
  } catch (error) {
    if (error instanceof HttpError) return reply({ error: error.message }, error.status)
    return reply({ error: error instanceof Error ? error.message : 'Save failed' }, 500)
  }
}
