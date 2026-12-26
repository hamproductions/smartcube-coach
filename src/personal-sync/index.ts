import { hashOf, merge } from './merge'
import { fetchContents, pushQueue, stage } from './push'
import { keyOf, settle, splitKey, type Known, type Queued, type Staged } from './records'
import type { Collection, Json, Phase, Status, SyncOptions, Write } from './types'

export type * from './types'
export { hashOf, merge } from './merge'

type PullAnswer = {
  epoch: string | null
  reset: boolean
  positions: Record<string, number>
  left: number
  records: Array<{ collection: string; id: string; version: number; deleted: boolean; content: Json }>
}

class Stopped extends Error {
  readonly phase: Phase
  constructor(phase: Phase, message: string) {
    super(message)
    this.phase = phase
  }
}

const SOON = 2_000
const REGULARLY = 5 * 60_000
const DAY = 24 * 60 * 60_000
async function* everyRecord(collection: Collection): AsyncGenerator<[string, Json]> {
  if (collection.entries) return yield* await collection.entries()
  for (const id of await collection.ids()) {
    const content = await collection.read(id)
    if (content !== undefined) yield [id, content]
  }
}
const isFull = (error: unknown) => error instanceof Error && (error.name === 'QuotaExceededError' || /quota/i.test(error.message))

export function createSync({ collections, platform, backup, onApplied }: SyncOptions) {
  const { store } = platform
  const listeners = new Set<() => void>()
  let status: Status = { phase: 'idle', done: 0, total: 0, waiting: 0, staged: 0, refused: 0 }
  let cancelTimer: (() => void) | undefined
  let dueAt = Infinity
  let failures = 0
  let started = false
  let running: Promise<void> | undefined
  let marks = Promise.resolve()

  const show = (next: Partial<Status>) => {
    status = { ...status, ...next }
    for (const listener of listeners) listener()
  }

  async function ask<T>(action: 'push' | 'pull' | 'fetch', body: Json): Promise<T> {
    let answer
    try {
      answer = await platform.send(action, body)
    } catch {
      throw new Stopped('offline', 'The server cannot be reached')
    }
    if (answer.status === 401 || answer.status === 403) throw new Stopped('signed-out', 'Sign in again to sync')
    if (answer.status !== 200) {
      const reason = (answer.body as { error?: string } | null)?.error
      throw new Stopped(answer.status >= 500 && answer.status !== 507 ? 'offline' : 'failed', reason ?? `The server answered ${answer.status}`)
    }
    return answer.body as T
  }

  const queueWrite = (key: string, deleted?: true): Write => ({ table: 'queue', key, value: { mark: platform.newId(), ...(deleted ? { deleted } : {}) } satisfies Queued })

  function mark(collection: string, id: string, deleted?: true) {
    marks = marks.then(() => store.write([queueWrite(keyOf(collection, id), deleted)])).catch(() => store.write([{ table: 'meta', key: 'compare', value: true }])).catch(() => undefined)
    schedule(SOON)
  }

  /** Compares everything in the app with what was last agreed, so a change that was never reported still gets sent. */
  async function compare(everything = true) {
    if (everything) show({ phase: 'checking', done: 0, total: 0 })
    const missing: string[] = []
    let onDevice = 0
    const compared = Object.entries(collections).filter(([, collection]) => everything || collection.unreported)
    for (const [name, collection] of compared) {
      const isIntact = collection.unreported?.check() ?? false
      const known = new Map(await store.list<Known>('known', keyOf(name, '')))
      const writes: Write[] = []
      for await (const [id, content] of everyRecord(collection)) {
        const key = keyOf(name, id)
        onDevice += 1
        const queued = await store.get<Queued>('queue', key)
        if (queued ? queued.refused : known.get(key)?.hash !== hashOf(content)) writes.push(queueWrite(key))
        known.delete(key)
      }
      for (const [key, entry] of known) {
        if (entry.hash === null || (await store.get<Queued>('queue', key))?.deleted || await store.get('staged', key)) continue
        if (isIntact) writes.push(queueWrite(key, true))
        else missing.push(key)
      }
      if (writes.length) await store.write(writes)
    }
    if (everything && !await store.get('meta', 'connected')) {
      if (onDevice) await backup?.()
      await store.write([{ table: 'meta', key: 'connected', value: platform.now() }])
    }
    if (missing.length) {
      const found = await fetchContents(ask, missing)
      const there = new Set(found.map((record) => keyOf(record.collection, record.id)))
      await store.write([...stage(found), ...missing.filter((key) => !there.has(key)).map((key): Write => ({ table: 'known', key, value: undefined }))])
    }
    for (const [, collection] of compared) collection.unreported?.mark()
    if (everything) await store.write([{ table: 'meta', key: 'compared', value: platform.now() }, { table: 'meta', key: 'compare', value: undefined }])
  }

  async function settleAll(atStart: boolean) {
    const applied = new Map<string, string[]>()
    let staged = 0
    for (const [key] of await store.list<Staged>('staged')) {
      const [name, id] = splitKey(key)
      const collection = collections[name]
      if (!collection) continue
      const outcome = await settle(store, collection, key, atStart)
      if (outcome === 'written') applied.set(name, [...(applied.get(name) ?? []), id])
      if (outcome === 'waiting') staged += 1
      if (outcome === 'unsent' && !await store.get('queue', key)) await store.write([queueWrite(key)])
    }
    show({ staged })
    for (const [name, ids] of applied) onApplied?.(name, ids)
  }

  async function forgetVersions(epoch: string | null) {
    const known = await store.list<Known>('known')
    const staged = await store.list<Staged>('staged')
    await store.write([
      ...known.map(([key, entry]): Write => ({ table: 'known', key, value: { version: null, hash: entry.hash === null ? null : '', restored: true } satisfies Known })),
      ...staged.map(([key]): Write => ({ table: 'staged', key, value: undefined })),
      { table: 'meta', key: 'positions', value: undefined },
      { table: 'meta', key: 'epoch', value: epoch },
      { table: 'meta', key: 'compare', value: true }
    ])
  }

  async function pull() {
    let received = 0
    for (;;) {
      const saved = await store.get<Record<string, number>>('meta', 'positions')
      const epoch = await store.get<string>('meta', 'epoch')
      const positions = Object.fromEntries(Object.keys(collections).map((name) => [name, saved?.[name] ?? 0]))
      const page = await ask<PullAnswer>('pull', { epoch, positions, problem: status.refused ? `${status.refused} records refused` : undefined })
      if (page.reset) {
        await forgetVersions(page.epoch)
        return 'reset'
      }
      const fresh: typeof page.records = []
      for (const record of page.records) {
        const key = keyOf(record.collection, record.id)
        const seen = Math.max((await store.get<Known>('known', key))?.version ?? 0, (await store.get<Staged>('staged', key))?.version ?? 0)
        if (record.version > seen) fresh.push(record)
      }
      await store.write([
        ...stage(fresh),
        { table: 'meta', key: 'positions', value: { ...saved, ...page.positions } },
        ...(page.epoch ? [{ table: 'meta', key: 'epoch', value: page.epoch } as const] : [])
      ])
      received += page.records.length
      if (received) show({ phase: 'receiving', done: received, total: received + page.left })
      await settleAll(false)
      if (page.left === 0) return 'done'
    }
  }

  const push = (urgent: boolean) => pushQueue(store, collections, ask, platform.now(), urgent, (done, total) => show({ phase: 'sending', done, total }))

  async function round(everything: boolean, urgent: boolean) {
    await marks
    const compared = await store.get<number>('meta', 'compared')
    if (everything || compared === undefined || platform.now() - compared > DAY || await store.get('meta', 'compare')) await compare()
    else await compare(false)
    await push(urgent)
    if (await pull() === 'reset') {
      await compare()
      await push(urgent)
      await pull()
    }
    await settleAll(false)
    await push(urgent)
  }

  async function report(phase: Phase, message?: string) {
    const queue = await store.list<Queued>('queue').catch(() => [])
    const refused = queue.filter(([, entry]) => entry.refused)
    show({
      phase, message: message ?? refused[0]?.[1].refused, done: 0, total: 0,
      waiting: queue.length - refused.length, refused: refused.length,
      lastSynced: await store.get<number>('meta', 'synced').catch(() => undefined)
    })
  }

  async function run(everything: boolean, urgent: boolean) {
    let entered = false
    try {
      entered = await platform.alone(async () => {
        await round(everything, urgent)
        await store.write([{ table: 'meta', key: 'synced', value: platform.now() }])
      })
      failures = 0
      await report('idle')
      schedule(entered ? REGULARLY : SOON * 3)
    } catch (error) {
      failures += 1
      const phase = error instanceof Stopped ? error.phase : isFull(error) ? 'full' : 'failed'
      const message = error instanceof Error ? error.message : String(error)
      await report(phase, phase === 'full' ? 'This browser has no space left. New progress is still sent to the server' : message)
      if (phase !== 'signed-out') schedule(Math.min(5_000 * 2 ** (failures - 1), REGULARLY * 2))
    }
  }

  function schedule(delay: number) {
    const at = platform.now() + delay
    if (!started || at >= dueAt) return
    cancelTimer?.()
    dueAt = at
    cancelTimer = platform.later(delay, () => {
      dueAt = Infinity
      void syncNow(false, false)
    })
  }

  async function syncNow(everything: boolean, urgent: boolean): Promise<void> {
    if (running) {
      await running
      if (!everything) return schedule(SOON)
    }
    running ??= run(everything, urgent).finally(() => { running = undefined })
    return running
  }

  return {
    /** Reports a record the app just wrote. Returns at once. */
    touch: (collection: string, id: string) => mark(collection, id),
    /** Reports a record the user deleted. A record that is only missing is never treated as deleted. */
    removed: (collection: string, id: string) => mark(collection, id, true),
    /** Call before the app reads its data: writes newer copies of data the app keeps in memory. */
    applyStaged: () => settleAll(true).catch(() => undefined),
    /** Call when the app replaced its data as a whole, for example from a backup file. */
    compareSoon() {
      marks = marks.then(() => store.write([{ table: 'meta', key: 'compare', value: true }])).catch(() => undefined)
      schedule(SOON)
    },
    start() {
      if (started) return () => undefined
      started = true
      const stop = platform.onWake(() => { void syncNow(false, true) })
      void syncNow(false, true)
      return () => {
        started = false
        cancelTimer?.()
        dueAt = Infinity
        stop()
      }
    },
    syncNow: () => syncNow(true, true),
    /** False on a device that has never finished a sync, where the app may want to wait for its data. */
    hasSynced: async () => await store.get('meta', 'synced') !== undefined,
    /** Joins records from a file or another copy of the app into this one. What is already here wins a clash. */
    async adopt(name: string, records: Array<[string, Json]>) {
      const collection = collections[name]
      let added = 0
      for (const [id, content] of records) {
        await collection.replace(id, (current) => {
          const value = current === undefined ? content : merge(undefined, current, content, 'mine', collection.rule?.(id)).value
          if (current !== undefined && hashOf(value) === hashOf(current)) return undefined
          added += 1
          return { write: value }
        })
      }
      this.compareSoon()
      return added
    },
    getStatus: () => status,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    }
  }
}

export type Sync = ReturnType<typeof createSync>
