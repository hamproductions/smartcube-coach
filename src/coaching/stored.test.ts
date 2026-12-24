import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { clearDatabase, repositories } from '../storage/database'
import { composeSession, composeSpot } from './compose'
import { importHistoryText } from './history/importHistory'
import { dropRun, isOpen, isResumable, readRun, saveRun, sessionDoneToday, startRun } from './run/savedRun'

const progress = { blockIndex: 1, rep: 2, skipped: 0, results: [{ id: 'r' } as never] }
const plan = composeSession({ solves: [], stages: [], attempts: [] }, 'short')

const row = (id: number) => ({
  solve_id: id, date: '2026-11-01T10:00:00Z', total_time: 400, scramble: 'R U', session_name: 'Default', raw_solution: "U' R'", raw_timestamps: [0, 400]
})
const file = JSON.stringify([row(1), row(2)])

describe('what the coach keeps', () => {
  beforeEach(clearDatabase)
  afterEach(clearDatabase)

  it('keeps an unfinished session while a single drill runs', async () => {
    await startRun(plan)
    await saveRun({ ...(await readRun('session'))!, progress })
    await startRun(composeSpot({ attempts: [] }, { caseId: 'pll-aa' }))
    expect(isResumable(await readRun('session'))).toBe(true)
    expect((await readRun('drill'))?.plan.size).toBe('spot')
    expect(window.location.hash).toBe('#/coach/drill')
  })

  it('calls the day done only after a whole session', async () => {
    const drill = { id: 'd', plan: composeSpot({ attempts: [] }, { caseId: 'pll-aa' }), progress, savedAt: 0, finished: true }
    await saveRun(drill)
    await saveRun({ id: 's', plan, progress, savedAt: 0 })
    await dropRun()
    expect(await sessionDoneToday()).toBe(false)
    expect(await readRun('session')).toBeUndefined()
    await saveRun({ id: 's', plan, progress, savedAt: 0, finished: true })
    expect(await sessionDoneToday()).toBe(true)
  })

  it('leaves a session from an earlier day behind', async () => {
    const run = { id: 's', plan, progress, savedAt: Date.now() - 3 * 86_400_000 }
    expect(isOpen(run)).toBe(false)
    expect(isResumable(run)).toBe(false)
  })

  it('keeps a penalty the solver set when the export is read again', async () => {
    await importHistoryText(file)
    await repositories.solves.put({ ...(await repositories.solves.get('acubemy-1'))!, penalty: 'dnf' })
    await importHistoryText(file)
    expect((await repositories.solves.get('acubemy-1'))?.penalty).toBe('dnf')
  })

  it('does not bring back an imported solve that was deleted', async () => {
    await importHistoryText(file)
    await repositories.solves.remove('acubemy-1')
    await importHistoryText(JSON.stringify([row(1), row(2), row(3)]))
    expect((await repositories.solves.all()).map((solve) => solve.id).sort()).toEqual(['acubemy-2', 'acubemy-3'])
  })
})
