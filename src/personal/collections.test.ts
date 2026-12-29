import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import type { SolveRecord, StageRecord } from '../domain/models'
import { onRecordChange } from '../storage/changes'
import { clearDatabase, putHistory, repositories, setPenalty } from '../storage/database'
import { exportAllData } from '../storage/transfer'
import { merge } from '../personal-sync'
import { collections, fromBackup, practisedCase } from './collections'

const solve = (id: string, extra: Partial<SolveRecord> = {}): SolveRecord => ({
  id, sessionId: 'default', puzzle: '3x3x3', scramble: "R U R'", scrambleGenerator: 'test', startedAt: 1_000, endedAt: 12_420,
  penalty: 'none', analysisVersion: '7', rawEventIds: [], moves: ['R', 'U'], moveOffsetsMs: [0, 90], ...extra
})
const stage = (solveId: string, name: string): StageRecord => ({
  id: `${solveId}-${name}`, solveId, method: 'CFOP', name, startEvent: 0, firstMoveEvent: 0, endEvent: 1, moveCount: 2, rotationCount: 0, confidence: 1
})
const gyro = [[0, 0, 0, 0, 1], [16, 0, 0.1, 0, 0.99]]

describe('records the account keeps', () => {
  beforeEach(async () => { onRecordChange(undefined); await clearDatabase() })

  it('keeps a solve and its stages together, and rotation samples apart', async () => {
    await putHistory([solve('a', { gyro, gyroReference: [0, 0, 0, 1] })], [stage('a', 'cross'), stage('a', 'f2l')])
    const [[id, content]] = await collections.solves.entries!()
    expect(id).toBe('a')
    expect(content).toEqual(await collections.solves.read('a'))
    expect(JSON.stringify(content)).not.toContain('gyro')
    expect(await collections.recordings.read('a')).toEqual({ gyro, gyroReference: [0, 0, 0, 1] })
    expect(collections.solves.title!('a', content)).toBe('Solve 11.42 s, 1970-01-01')
    const morning = new Date(2027, 0, 1, 8, 30).getTime()
    expect(collections.solves.title!('a', { ...(content as object), solve: { ...(content as unknown as { solve: object }).solve, startedAt: morning, endedAt: morning + 9000 } })).toBe('Solve 9.00 s, 2027-01-01')
    // The clock of a drill starts with the page, so its start says nothing about the day.
    expect(collections.attempts.title!('a', { startedAt: 301_270, recordedAt: morning })).toBe('Drill, 2027-01-01')
  })

  it('writes a solve from another device without losing the rotation samples here', async () => {
    await putHistory([solve('a', { gyro })], [stage('a', 'cross'), stage('a', 'old')])
    await repositories.solves.all()
    await repositories.stages.all()
    await collections.solves.replace('a', () => ({ write: { solve: solve('a', { penalty: '+2' }), stages: [stage('a', 'cross')] } }))
    expect(await repositories.solves.get('a')).toMatchObject({ penalty: '+2', gyro })
    expect((await repositories.stages.all()).map((entry) => entry.id)).toEqual(['a-cross'])
    expect((await repositories.stages.forSolve('a')).map((entry) => entry.id)).toEqual(['a-cross'])
    await collections.solves.replace('a', () => ({ remove: true }))
    expect(await repositories.solves.all()).toEqual([])
    expect(await repositories.stages.all()).toEqual([])
  })

  it('lets rotation samples wait for their solve', async () => {
    expect(await collections.recordings.replace('a', () => ({ write: { gyro } }))).toBe('not yet')
    expect(await repositories.solves.get('a')).toBeUndefined()
    await putHistory([solve('a')], [])
    expect(await collections.recordings.replace('a', () => ({ write: { gyro } }))).toBeUndefined()
    expect(await repositories.solves.get('a')).toMatchObject({ gyro })
  })

  it('reports what the app writes, by solve', async () => {
    const seen: string[] = []
    onRecordChange((store, id, removed) => { seen.push(`${store}:${id}${removed ? ' removed' : ''}`) })
    await repositories.solves.put(solve('a'))
    await repositories.stages.put(stage('a', 'cross'))
    await repositories.settings.put({ key: 'preferences', value: {} })
    await repositories.solves.remove('a')
    await putHistory([solve('b')], [stage('b', 'cross')])
    expect(seen).toEqual(['solves:a', 'stages:a-cross', 'solves:a', 'settings:preferences', 'solves:a removed', 'solves:b'])
  })

  it('keeps a running session on its own device', async () => {
    await repositories.settings.put({ key: 'coach.run', value: { id: 1 } })
    await repositories.settings.put({ key: 'coach.done', value: 5 })
    expect(await collections.settings.ids()).toEqual(['coach.done'])
    expect(await collections.settings.read('coach.run')).toBeUndefined()
  })

  it('never lets an untouched case replace a practised one', () => {
    const fresh = { id: 'c', mastery: 0, dueAt: 9_000 }
    const overdue = { id: 'c', mastery: 0.4, dueAt: 100 }
    const edited = { id: 'c', mastery: 0, dueAt: 50, algorithm: 'mine' }
    const later = { id: 'c', mastery: 0.2, dueAt: 5_000 }
    for (const [left, right, best] of [[fresh, overdue, overdue], [fresh, edited, edited], [overdue, later, later]]) {
      expect(practisedCase(undefined, left, right)).toBe(best)
      expect(practisedCase(undefined, right, left)).toBe(best)
    }
  })

  it('changes a penalty without bringing back an older copy of the solve', async () => {
    await repositories.solves.put(solve('a', { comment: 'from the other device' }))
    await setPenalty('a', 'dnf')
    expect(await repositories.solves.get('a')).toMatchObject({ penalty: 'dnf', comment: 'from the other device' })
  })

  it('turns a backup file into the same records', async () => {
    await putHistory([solve('a', { gyro })], [stage('a', 'cross')])
    await repositories.settings.put({ key: 'preferences', value: { playbackSpeed: 2 } })
    await repositories.sessions.put({ id: 's', name: 'OH', createdAt: 1, puzzle: '333' })
    const backup = JSON.parse(JSON.stringify(await exportAllData()))
    const records = Object.fromEntries(fromBackup(backup))
    expect(records.solves).toEqual(await collections.solves.entries!())
    expect(records.recordings).toEqual(await collections.recordings.entries!())
    expect(records.sessions.map(([id]: [string, unknown]) => id)).toContain('s')
    expect(records.settings).toContainEqual(['preferences', { key: 'preferences', value: { playbackSpeed: 2 } }])
  })
})

it('takes what came of an exercise from one device as a whole, and keeps the openings of both', () => {
  const entry = (opened: number[], outcome: string, at: number) => ({ key: 'coach.other', value: { first: { opened, verdict: { outcome, at, text: outcome } } } })
  const rule = collections.settings.rule!('coach.other')
  const { value } = merge(entry([1], 'same', 5), entry([1, 7], 'same', 8), entry([1, 9], 'helped', 10), 'mine', rule)
  expect(value).toEqual(entry([1, 7, 9], 'helped', 10))
  const without = { key: 'coach.other', value: { first: { opened: [1, 7] } } }
  expect(merge({ key: 'coach.other', value: { first: { opened: [1] } } }, without, entry([1], 'helped', 8), 'mine', rule).value).toEqual(entry([1, 7], 'helped', 8))
})
