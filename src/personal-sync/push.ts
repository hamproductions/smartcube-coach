import { hashOf, merge, stableJson } from './merge'
import { agreed, dequeue, keyOf, splitKey, type Known, type Queued, type Staged } from './records'
import type { Collection, Json, SyncStore, Write } from './types'

const BATCH_BYTES = 1_500_000
const BATCH_RECORDS = 200
const RECORD_BYTES = 4_000_000

type Change = { collection: string; id: string; base_version?: number | null; content?: Json; deleted?: true; aside?: true; title?: string }
type Result = { status: 'accepted'; version: number } | { status: 'conflict'; version: number; deleted: boolean } | { status: 'refused'; reason: string }
type Prepared = { change?: Change; aside?: Change; write(result: Result | undefined): Promise<Write[]> }
type ServerRecord = { collection: string; id: string; version: number; deleted: boolean; content: Json }
type Ask = <T>(action: 'push' | 'fetch', body: Json) => Promise<T>
type Collections = Record<string, Collection>

async function baseOf(ask: Ask, collection: string, known: Known | undefined) {
  if (!known || known.base !== undefined || known.version === null || known.hash === null) return known?.base
  const { records } = await ask<{ records: ServerRecord[] }>('fetch', { collection, version: known.version })
  return records[0]?.content ?? undefined
}

const nothing = async (): Promise<Write[]> => []

async function prepareDeletion(store: SyncStore, key: string, queued: Queued, known: Known | undefined, staged: Staged | undefined): Promise<Prepared> {
  const [collection, id] = splitKey(key)
  if (staged) {
    return { write: async () => [
      ...await dequeue(store, key, queued.mark),
      ...(staged.deleted ? [
        { table: 'known', key, value: { version: staged.version, hash: null } satisfies Known } as const,
        { table: 'staged', key, value: undefined } as const
      ] : [])
    ] }
  }
  return {
    change: { collection, id, base_version: known?.version, deleted: true },
    write: async (result) => {
      if (result?.status !== 'accepted') return []
      return [...await dequeue(store, key, queued.mark), { table: 'known', key, value: { version: result.version, hash: null } satisfies Known }]
    }
  }
}

async function prepare(store: SyncStore, collections: Collections, ask: Ask, now: number, key: string, queued: Queued): Promise<Prepared> {
  const [name, id] = splitKey(key)
  const collection = collections[name]
  if (!collection) return { write: nothing }
  const known = await store.get<Known>('known', key)
  const staged = await store.get<Staged>('staged', key)
  const mine = await collection.read(id)
  if (mine === undefined) return queued.deleted ? prepareDeletion(store, key, queued, known, staged) : { write: () => dequeue(store, key, queued.mark) }

  const hash = hashOf(mine)
  if (known?.hash === hash && known.version !== null) return { write: () => dequeue(store, key, queued.mark) }

  const title = collection.title?.(id, mine)
  const firstMeeting = !known || known.hash === null
  const merged = staged && !staged.deleted
    ? merge(await baseOf(ask, name, known), mine, staged.content, firstMeeting && !known?.restored ? 'theirs' : 'mine', collection.rule?.(id))
    : { value: mine, dropped: false }
  const aside: Change | undefined = merged.dropped ? { collection: name, id, content: mine, aside: true, title } : undefined
  const finish = async (version: number): Promise<Write[]> => {
    const isWhole = hashOf(merged.value) === hash
    return [
      { table: 'known', key, value: { ...agreed(collection, version, mine), sentAt: now } },
      { table: 'staged', key, value: isWhole ? undefined : { version, deleted: false, content: merged.value } satisfies Staged },
      ...await dequeue(store, key, queued.mark)
    ]
  }
  if (staged && !staged.deleted && hashOf(merged.value) === hashOf(staged.content)) return { aside, write: () => finish(staged.version) }
  return {
    change: { collection: name, id, base_version: staged?.version ?? known?.version, content: merged.value, title },
    aside,
    write: async (result) => {
      if (result?.status === 'refused') return (await store.get<Queued>('queue', key))?.mark === queued.mark ? [{ table: 'queue', key, value: { ...queued, refused: result.reason } }] : []
      return result?.status === 'accepted' ? finish(result.version) : []
    }
  }
}

export async function fetchContents(ask: Ask, wanted: string[]) {
  const found: ServerRecord[] = []
  const byCollection = new Map<string, string[]>()
  for (const key of wanted) {
    const [collection, id] = splitKey(key)
    byCollection.set(collection, [...(byCollection.get(collection) ?? []), id])
  }
  for (const [collection, ids] of byCollection) {
    let rest = ids
    while (rest.length) {
      const { records, later } = await ask<{ records: ServerRecord[]; later: string[] }>('fetch', { collection, ids: rest.slice(0, 100) })
      found.push(...records)
      rest = [...later, ...rest.slice(100)]
    }
  }
  return found
}

export const stage = (records: ServerRecord[]): Write[] =>
  records.map(({ collection, id, version, deleted, content }) => ({ table: 'staged', key: keyOf(collection, id), value: { version, deleted, content } satisfies Staged }))

/** Sends everything in the queue. A conflict is fetched, merged and sent again, so another device can only delay this, not lose it. */
export async function pushQueue(store: SyncStore, collections: Collections, ask: Ask, now: number, urgent: boolean, onProgress: (done: number, total: number) => void) {
  const order = Object.keys(collections)
  const placeOf = (key: string) => order.indexOf(splitKey(key)[0])
  const isEarly = async (key: string) => {
    const every = urgent ? undefined : collections[splitKey(key)[0]].every
    return every !== undefined && now - ((await store.get<Known>('known', key))?.sentAt ?? 0) < every
  }
  let done = 0
  for (let round = 0; round < 6; round++) {
    const waiting: Array<[string, Queued]> = []
    for (const [key, entry] of await store.list<Queued>('queue')) {
      if (!entry.refused && placeOf(key) >= 0 && !await isEarly(key)) waiting.push([key, entry])
    }
    waiting.sort(([left], [right]) => placeOf(left) - placeOf(right))
    if (!waiting.length) return
    let batch: Prepared[] = []
    let bytes = 0
    const flush = async () => {
      const changes = batch.flatMap(({ aside, change }) => [aside, change].filter((entry) => entry !== undefined))
      const { results } = changes.length ? await ask<{ results: Result[] }>('push', { changes }) : { results: [] }
      const conflicts: string[] = []
      const writes: Write[] = []
      let index = 0
      for (const prepared of batch) {
        if (prepared.aside) index += 1
        const result = prepared.change ? results[index++] : undefined
        if (result?.status === 'conflict' && prepared.change) conflicts.push(keyOf(prepared.change.collection, prepared.change.id))
        else writes.push(...await prepared.write(result))
      }
      await store.write(writes)
      if (conflicts.length) await store.write(stage(await fetchContents(ask, conflicts)))
      done += batch.length - conflicts.length
      onProgress(done, done + Math.max(0, waiting.length - done))
      batch = []
      bytes = 0
    }
    for (const [key, queued] of waiting) {
      const prepared = await prepare(store, collections, ask, now, key, queued)
      const size = prepared.change || prepared.aside ? stableJson([prepared.change, prepared.aside]).length : 0
      if (size > RECORD_BYTES) {
        await store.write(await prepared.write({ status: 'refused', reason: `${splitKey(key)[1]} is too large to sync` }))
        continue
      }
      if (batch.length && (bytes + size > BATCH_BYTES || batch.length >= BATCH_RECORDS)) await flush()
      batch.push(prepared)
      bytes += size
    }
    await flush()
  }
}
