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

  it('reads an export without raw data, and never puts it over raw turns', async () => {
    const plain = (id: number) => ({ ...row(id), raw_solution: undefined, raw_timestamps: undefined, solution: "x2 U2 y r M2'", move_times: [0, 400, 500, 900, 1400], total_time: 1400 })
    expect(await importHistoryText(file)).toMatchObject({ solves: 2, added: 2 })
    expect(await importHistoryText(JSON.stringify([row(1), plain(2), plain(3)]))).toMatchObject({ solves: 3, added: 1 })
    expect((await repositories.solves.get('acubemy-2'))?.moves).toEqual(["U'", "R'"])
    const rebuilt = (await repositories.solves.get('acubemy-3'))!
    expect(rebuilt.moves).toHaveLength(7)
    expect(rebuilt.moves.slice(0, 2)).toEqual(['D', 'D'])
    expect(rebuilt.moveOffsetsMs).toEqual([265, 400, 900, 1265, 1265, 1400, 1400])
    await repositories.solves.put({ ...rebuilt, analysisVersion: 'analysed here', penalty: '+2' })
    await repositories.stages.put({ id: 'old', solveId: 'acubemy-3', method: 'CFOP', name: 'Cross', startEvent: 0, endEvent: 1, moveCount: 2 } as never)
    await importHistoryText(JSON.stringify([row(3)]))
    expect(await repositories.solves.get('acubemy-3')).toMatchObject({ moves: ["U'", "R'"], penalty: '+2', verificationDetail: 'imported from acubemy' })
    expect(await repositories.stages.forSolve('acubemy-3')).toEqual([])
  })

  it('does not bring back an imported solve that was deleted', async () => {
    await importHistoryText(file)
    await repositories.solves.remove('acubemy-1')
    await importHistoryText(JSON.stringify([row(1), row(2), row(3)]))
    expect((await repositories.solves.all()).map((solve) => solve.id).sort()).toEqual(['acubemy-2', 'acubemy-3'])
  })
})
