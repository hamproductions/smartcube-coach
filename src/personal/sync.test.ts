import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SmartCubeCoachBackup, SolveRecord } from '../domain/models'
import { clearDatabase, repositories } from '../storage/database'
import { exportAllData } from '../storage/transfer'
import { collections } from './collections'
import { addBackup } from './sync'

const solve = (id: string, extra: Partial<SolveRecord> = {}) => ({
  id, sessionId: 'default', puzzle: '3x3x3', scramble: 'R', scrambleGenerator: 'test', startedAt: 1_000, endedAt: 12_420,
  penalty: 'none', analysisVersion: '7', rawEventIds: [], moves: ["R'"], ...extra
}) as SolveRecord

describe('a backup file in the signed-in copy', () => {
  beforeEach(async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
    localStorage.clear()
    await clearDatabase()
  })

  it('brings back solves and the choices kept outside the database, and keeps what is here', async () => {
    await repositories.solves.put(solve('a'))
    localStorage.setItem('free-pair:mode', 'blind')
    localStorage.setItem('sheet:f2l-slot', 'BL')
    localStorage.setItem('smartcube-coach:cube-mac:GANi4_A26E', '0C:3D:5E:00:00:00')
    const saved = JSON.parse(JSON.stringify({ backup: await exportAllData(), choices: await collections.choices.entries!() }))
    await clearDatabase()
    localStorage.clear()
    await repositories.solves.put(solve('here'))
    expect(await addBackup(saved)).toBe(false)
    expect((await repositories.solves.all()).map(({ id }) => id).sort()).toEqual(['a', 'here'])
    expect(localStorage.getItem('free-pair:mode')).toBe('blind')
    expect(localStorage.getItem('sheet:f2l-slot')).toBe('BL')
    expect(localStorage.getItem('smartcube-coach:cube-mac:GANi4_A26E')).toBe('0C:3D:5E:00:00:00')
  })

  it('changes nothing when the file is damaged', async () => {
    await repositories.solves.put(solve('here'))
    const whole = await exportAllData()
    const damaged = [{ ...whole, solves: [solve('new'), {}] }, { ...whole, solves: [solve('new')], stages: undefined }, { ...whole, solves: [solve('new')], settings: [null] }, { format: 'other' }]
    for (const backup of damaged) await expect(addBackup({ backup: backup as unknown as SmartCubeCoachBackup })).rejects.toThrow()
    expect((await repositories.solves.all()).map(({ id }) => id)).toEqual(['here'])
  })
})

describe('changes on a page that is not connected', () => {
  const change = async () => {
    vi.resetModules()
    const { openPersonal } = await import('./sync')
    const { repositories: fresh } = await import('../storage/database')
    expect(await openPersonal()).toBe(false)
    await fresh.solves.put(solve('made'))
    await fresh.solves.put(solve('deleted'))
    await fresh.solves.remove('deleted')
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  const opened = async () => (await indexedDB.databases()).some(({ name }) => name === 'personal-sync:smartcube-coach')

  it('are nobody\'s business for a visitor, and wait for the next sign-in where one was connected before', async () => {
    const fetched = vi.fn(() => Promise.reject(new TypeError('offline')))
    vi.stubGlobal('fetch', fetched)
    vi.stubGlobal('indexedDB', new IDBFactory())
    localStorage.clear()
    await change()
    expect(await opened()).toBe(false)
    localStorage.setItem('personal-sync:smartcube-coach:before', 'yes')
    await change()
    const { indexedDbStore } = await import('../personal-sync/browser')
    const queue = await indexedDbStore('personal-sync:smartcube-coach').list<{ deleted?: true }>('queue')
    expect(queue.filter(([key]) => key.includes('solves')).map(([key, entry]) => `${key.split(/[^a-z]/i).at(-1)} ${entry.deleted ?? false}`).sort()).toEqual(['deleted true', 'made false'])
    expect(fetched).not.toHaveBeenCalled()
  })
})
