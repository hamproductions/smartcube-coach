import { openDB } from 'idb'
import { expect, it, vi } from 'vitest'

it('goes on with a database that newer pages have upgraded, and loses nothing', async () => {
  const { getDatabase, repositories } = await import('./database')
  await repositories.settings.put({ key: 'before', value: 'the update' })
  ;(await getDatabase()).close()
  const newer = await openDB('smart-cube-coach', 6, { upgrade: (database) => { database.createObjectStore('later') } })
  newer.close()

  vi.resetModules()
  const older = await import('./database')
  expect((await older.repositories.settings.get('before'))?.value).toBe('the update')
  await older.repositories.settings.put({ key: 'after', value: 'going back' })
  expect((await older.repositories.settings.get('after'))?.value).toBe('going back')
  expect((await older.getDatabase()).version).toBe(6)
  ;(await older.getDatabase()).close()
})
