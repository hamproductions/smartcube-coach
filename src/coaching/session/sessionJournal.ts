import { openDB } from 'idb'

const database = () => openDB('smartcube-coach-session-journal', 1, {
  upgrade(db) { db.createObjectStore('sessions') }
})

let connection: ReturnType<typeof database> | undefined

export async function readSessionJournal<T>(sessionId: string): Promise<T | undefined> {
  connection ??= database()
  return (await connection).get('sessions', sessionId)
}

export async function writeSessionJournal(sessionId: string, value: unknown) {
  connection ??= database()
  await (await connection).put('sessions', value, sessionId)
}

export function currentCoachSessionId(create: () => string) {
  const key = 'coach-session-id'
  try {
    const existing = sessionStorage.getItem(key)
    if (existing) return existing
    const id = create()
    sessionStorage.setItem(key, id)
    return id
  } catch {
    return create()
  }
}
