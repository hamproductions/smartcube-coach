import { hashOf } from './merge'
import type { Collection, Json, SyncStore, Write } from './types'

/** What this device and the server last agreed on. `hash` is null when the record was gone, '' when it has to be compared again. */
export type Known = { version: number | null; hash: string | null; base?: Json; restored?: true; sentAt?: number }
export type Staged = { version: number; deleted: boolean; content: Json }
export type Queued = { mark: string; deleted?: true; refused?: string }

export const keyOf = (collection: string, id: string) => `${collection}\n${id}`
export const splitKey = (key: string): [string, string] => {
  const cut = key.indexOf('\n')
  return [key.slice(0, cut), key.slice(cut + 1)]
}

export const agreed = (collection: Collection, version: number | null, content: Json): Known => ({
  version, hash: hashOf(content), ...(collection.keepBase === false ? {} : { base: content })
})

/** Leaves the queue entry alone when the app changed the record again in the meantime. */
export async function dequeue(store: SyncStore, key: string, mark: string | undefined): Promise<Write[]> {
  if (mark === undefined || (await store.get<Queued>('queue', key))?.mark !== mark) return []
  return [{ table: 'queue', key, value: undefined }]
}

/** Writes a newer server copy into the app when nothing on this device would be lost by it. */
export async function settle(store: SyncStore, collection: Collection, key: string, atStart: boolean): Promise<'written' | 'waiting' | 'unsent' | 'same'> {
  const staged = await store.get<Staged>('staged', key)
  if (!staged) return 'same'
  const known = await store.get<Known>('known', key)
  const queued = await store.get<Queued>('queue', key)
  const [, id] = splitKey(key)
  const stagedHash = staged.deleted ? null : hashOf(staged.content)
  let outcome = 'same' as 'written' | 'waiting' | 'unsent' | 'same'
  const answer = await collection.replace(id, (current) => {
    const currentHash = current === undefined ? null : hashOf(current)
    if (currentHash === stagedHash) {
      outcome = 'same'
      return undefined
    }
    if (current !== undefined && currentHash !== known?.hash) {
      outcome = 'unsent'
      return undefined
    }
    if (current !== undefined && collection.live === false && !atStart) {
      outcome = 'waiting'
      return undefined
    }
    outcome = 'written'
    return staged.deleted ? { remove: true } : { write: staged.content }
  })
  if (answer === 'not yet') return 'waiting'
  if (outcome === 'waiting' || outcome === 'unsent') return outcome
  const next: Known = staged.deleted ? { version: staged.version, hash: null } : agreed(collection, staged.version, staged.content)
  await store.write([
    { table: 'known', key, value: next },
    { table: 'staged', key, value: undefined },
    ...(queued?.deleted ? await dequeue(store, key, queued.mark) : [])
  ])
  return outcome
}
