import 'fake-indexeddb/auto'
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
