import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SmartCubeCoachBackup, SolveRecord, StageRecord, TrainerAttempt } from '../domain/models'
import { defaultAlgorithms } from '../domain/training'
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
    await addBackup(saved)
    expect((await repositories.solves.all()).map(({ id }) => id).sort()).toEqual(['a', 'here'])
    expect(localStorage.getItem('free-pair:mode')).toBe('blind')
    expect(localStorage.getItem('sheet:f2l-slot')).toBe('BL')
    expect(localStorage.getItem('smartcube-coach:cube-mac:GANi4_A26E')).toBe('0C:3D:5E:00:00:00')
  })

  it('changes no record that is here, and fills in only cases nobody has touched', async () => {
    const [learned, reset, fresh] = defaultAlgorithms.slice(-3)
    const attempt = { id: 'try', caseId: reset.id, recordedAt: 1 } as TrainerAttempt
    const stage = (id: string) => ({ id, solveId: 'both', kind: 'cross' }) as unknown as StageRecord
    await repositories.solves.put(solve('both', { comment: 'old', analysisError: 'old' }))
    await repositories.stages.put(stage('dropped'))
    for (const record of [learned, reset, fresh]) await repositories.algorithms.put({ ...record, algorithm: "R U R'", mastery: 0.9, dueAt: 9_000 })
    await repositories.settings.put({ key: 'preferences', value: { old: true } })
    const backup = JSON.parse(JSON.stringify(await exportAllData()))
    await clearDatabase()
    const here = { solve: solve('both'), learned: { ...learned, algorithm: 'R U2', mastery: 0.6, dueAt: 100 }, reset: { ...reset, mastery: 0 } }
    await repositories.solves.put(here.solve)
    for (const record of [here.learned, here.reset, fresh]) await repositories.algorithms.put(record)
    await repositories.attempts.put(attempt)
    await repositories.settings.put({ key: 'preferences', value: { mine: true } })

    await addBackup({ backup })

    expect(await repositories.solves.get('both')).toEqual(here.solve)
    expect(await repositories.stages.forSolve('both')).toEqual([])
    expect(await repositories.algorithms.get(learned.id)).toEqual(here.learned)
    expect(await repositories.algorithms.get(reset.id)).toEqual(here.reset)
    expect(await repositories.algorithms.get(fresh.id)).toMatchObject({ algorithm: "R U R'", mastery: 0.9 })
    expect((await repositories.settings.get('preferences'))?.value).toEqual({ mine: true })
  })

  it('sends nothing from a device that is not connected to the account', async () => {
    const send = vi.fn(() => Promise.reject(new TypeError('offline')))
    vi.stubGlobal('fetch', send)
    await repositories.solves.put(solve('a'))
    const backup = await exportAllData()
    await clearDatabase()
    await addBackup({ backup })
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(await repositories.solves.all()).toHaveLength(1)
    expect(send).not.toHaveBeenCalled()
    expect((await indexedDB.databases()).map(({ name }) => name).filter((name) => name?.startsWith('personal-'))).toEqual([])
  })

  it('brings the level of a case back also when the backup was cut off the first time', async () => {
    const practised = defaultAlgorithms.at(-1)!
    await repositories.algorithms.put({ ...practised, mastery: 0.8 })
    await repositories.attempts.put({ id: 'try', caseId: practised.id, recordedAt: 1 } as TrainerAttempt)
    const backup = JSON.parse(JSON.stringify(await exportAllData()))
    await clearDatabase()
    await repositories.algorithms.put(practised)
    const cut = vi.spyOn(collections.algorithms, 'replace').mockRejectedValueOnce(new Error('the window was closed'))
    await expect(addBackup({ backup })).rejects.toThrow()
    cut.mockRestore()

    await addBackup({ backup })

    expect(await repositories.algorithms.get(practised.id)).toMatchObject({ mastery: 0.8 })
    expect(await repositories.attempts.all()).toHaveLength(1)
  })

  it('changes nothing when the file is damaged', async () => {
    await repositories.solves.put(solve('here'))
    const whole = await exportAllData()
    const damaged = [{ ...whole, solves: [solve('new'), {}] }, { ...whole, solves: [solve('new'), { id: 'only' }] }, { ...whole, solves: [solve('new')], stages: undefined }, { ...whole, solves: [solve('new')], settings: [null] }, { format: 'other' }]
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
