type Identified = { id: string }
type Change = { store: string; origin: string }

const CHANNEL = 'smartcube-coach:records'
const origin = Math.random().toString(36).slice(2)
const caches = new Map<string, { clear(): void }>()

const channel = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel(CHANNEL)
channel?.addEventListener('message', (event: MessageEvent<Change>) => {
  if (event.data?.origin !== origin) caches.get(event.data?.store)?.clear()
})
;(channel as { unref?(): void } | undefined)?.unref?.()

/** Every page reads the whole history. Reading it from disk each time costs over a second with thousands of solves, so it is read once and kept in step with every write. */
export class RecordCache<T extends Identified> {
  private records?: Map<string, T>
  private loading?: Promise<Map<string, T>>
  private version = 0

  constructor(private readonly store: string) { caches.set(store, this) }

  async all(read: () => Promise<T[]>): Promise<T[]> {
    if (this.records) return [...this.records.values()]
    const version = this.version
    this.loading ??= read().then((records) => new Map(records.map((record) => [record.id, record])))
    const loading = this.loading
    try {
      const records = await loading
      if (version === this.version) this.records = records
      return version === this.version ? [...records.values()] : this.all(read)
    } finally {
      if (this.loading === loading) this.loading = undefined
    }
  }

  put(records: T[]) {
    this.version += 1
    this.loading = undefined
    for (const record of records) this.records?.set(record.id, record)
    this.announce()
  }

  remove(id: string) {
    this.version += 1
    this.loading = undefined
    this.records?.delete(id)
    this.announce()
  }

  clear() {
    this.version += 1
    this.loading = undefined
    this.records = undefined
  }

  announce() { channel?.postMessage({ store: this.store, origin } satisfies Change) }
}
