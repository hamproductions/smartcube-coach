import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { clearDatabase, repositories } from './database'
import { reanalyseStoredSolves } from './reanalyseSolves'
import { ANALYSIS_VERSION, type SolveRecord, type StageRecord } from '../domain/models'
import { segmentCfop } from '../domain/reconstruction'

const reco = JSON.parse(readFileSync(`${process.cwd()}/public/reco/13444.json`, 'utf8')) as {
  scramble: string
  moves: string[]
}

const solve = (overrides: Partial<SolveRecord> = {}): SolveRecord => ({
  id: 'solve-1',
  sessionId: 'default',
  puzzle: '3x3x3',
  scramble: reco.scramble,
  scrambleGenerator: 'reco.nz',
  startedAt: 1_700_000_000_000,
  endedAt: 1_700_000_004_320,
  penalty: 'none',
  analysisVersion: '1',
  rawEventIds: [],
  moves: reco.moves,
  ...overrides
})

describe('reanalyseStoredSolves', () => {
  beforeEach(async () => { await clearDatabase() })

  it('gives an old solve the analysis it was recorded before', async () => {
    await repositories.solves.put(solve())
    // What the old analyser wrote: a move count and an optimal count, no moves, no case.
    const stages = await segmentCfop(reco.scramble, reco.moves.map((move, index) => ({ move, timestamp: index })), 'solve-1')
    for (const stage of stages) {
      const { optimalMoves: _moves, betterSlot: _slot, caseId: _id, caseName: _name, ...old } = stage
      await repositories.stages.put({ ...old, recognitionMs: 500, executionMs: 1_500, tps: 4 } as StageRecord)
    }

    expect((await reanalyseStoredSolves()).length).toBe(1)

    const after = await repositories.stages.forSolve('solve-1')
    expect(after.some((stage) => stage.optimalMoves?.length)).toBe(true)
    expect(after.some((stage) => stage.name.startsWith('F2L') && stage.caseName)).toBe(true)
    expect((await repositories.solves.get('solve-1'))?.analysisVersion).toBe(ANALYSIS_VERSION)
  }, 60_000)

  it('keeps what another device changed or deleted while the analysis ran', async () => {
    await repositories.solves.put(solve({ id: 'changed' }))
    await repositories.solves.put(solve({ id: 'deleted' }))
    const analysis = reanalyseStoredSolves()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect((await repositories.solves.get('changed'))?.analysisVersion).toBe('1')
    await repositories.solves.put(solve({ id: 'changed', penalty: 'dnf', comment: 'from the phone' }))
    await repositories.solves.remove('deleted')
    await analysis
    expect(await repositories.solves.get('changed')).toMatchObject({ penalty: 'dnf', comment: 'from the phone', analysisVersion: ANALYSIS_VERSION })
    expect(await repositories.solves.get('deleted')).toBeUndefined()
    expect(await repositories.stages.forSolve('deleted')).toEqual([])
  }, 60_000)

  it('keeps the timing that was actually measured', async () => {
    await repositories.solves.put(solve())
    const stages = await segmentCfop(reco.scramble, reco.moves.map((move, index) => ({ move, timestamp: index })), 'solve-1')
    for (const stage of stages) {
      await repositories.stages.put({ ...stage, recognitionMs: 1_234, executionMs: 5_678, tps: 2.5 })
    }

    await reanalyseStoredSolves()

    const after = await repositories.stages.forSolve('solve-1')
    expect(after.length).toBeGreaterThan(0)
    for (const stage of after) {
      expect(stage.recognitionMs).toBe(1_234)
      expect(stage.executionMs).toBe(5_678)
      expect(stage.tps).toBe(2.5)
    }
  }, 60_000)

  describe('when the analyser now draws a boundary elsewhere', () => {
    const timed = reco.moves.map((move, index) => ({ move, timestamp: index * 200 }))
    const timing = ({ name, recognitionMs, executionMs, tps }: StageRecord) => ({ name, recognitionMs, executionMs, tps })
    const inOrder = (stages: StageRecord[]) => [...stages].sort((left, right) => left.startEvent - right.startEvent)
    const putOlder = async (stages: StageRecord[]) => {
      const [first, second] = inOrder(stages).filter((stage) => stage.name.startsWith('F2L') && stage.moveCount > 0)
      for (const stage of stages) await repositories.stages.put(stage === first ? { ...stage, endEvent: stage.endEvent + 1 } : stage === second ? { ...stage, startEvent: stage.startEvent + 1 } : stage)
      return [first.name, second.name]
    }

    it('times the stages from the recorded turns', async () => {
      await repositories.solves.put(solve({ moveOffsetsMs: timed.map((event) => event.timestamp) }))
      const stages = await segmentCfop(reco.scramble, timed, 'solve-1')
      await putOlder(stages)
      await reanalyseStoredSolves()
      expect(inOrder(await repositories.stages.forSolve('solve-1')).map(timing)).toEqual(inOrder(stages).map(timing))
    }, 60_000)

    it('leaves those stages without a time when the turns were never timed', async () => {
      await repositories.solves.put(solve())
      const moved = await putOlder(await segmentCfop(reco.scramble, timed, 'solve-1'))
      await reanalyseStoredSolves()
      for (const stage of await repositories.stages.forSolve('solve-1')) {
        if (moved.includes(stage.name)) expect(timing(stage)).toEqual({ name: stage.name })
        else expect(stage.executionMs).toBeGreaterThanOrEqual(200)
      }
    }, 60_000)
  })

  it('does not touch a solve already on the current version', async () => {
    await repositories.solves.put(solve({ analysisVersion: ANALYSIS_VERSION }))
    await repositories.stages.put({
      id: 'solve-1:cross', solveId: 'solve-1', method: 'CFOP', name: 'Cross',
      startEvent: 0, firstMoveEvent: 0, endEvent: 1, moveCount: 2, confidence: 1
    } as StageRecord)

    expect((await reanalyseStoredSolves()).length).toBe(0)
    expect((await repositories.stages.forSolve('solve-1')).length).toBe(1)
  })

  it('skips a solve with no captured moves rather than emptying its breakdown', async () => {
    await repositories.solves.put(solve({ moves: [] }))
    await repositories.stages.put({
      id: 'solve-1:cross', solveId: 'solve-1', method: 'CFOP', name: 'Cross',
      startEvent: 0, firstMoveEvent: 0, endEvent: 1, moveCount: 2, confidence: 1
    } as StageRecord)

    expect((await reanalyseStoredSolves()).length).toBe(0)
    expect((await repositories.stages.forSolve('solve-1')).length).toBe(1)
    expect((await repositories.solves.get('solve-1'))?.analysisVersion).toBe('1')
  })

  it('marks a solve it could not analyse, keeping its stages, and does not try it again before the next version', async () => {
    await repositories.solves.put(solve({ moves: ['U'] }))
    await repositories.stages.put({
      id: 'solve-1:cross', solveId: 'solve-1', method: 'CFOP', name: 'Cross',
      startEvent: 0, firstMoveEvent: 0, endEvent: 0, moveCount: 1, confidence: 1
    } as StageRecord)

    const result = await reanalyseStoredSolves()

    expect(result).toHaveLength(1)
    const stored = await repositories.solves.get('solve-1')
    expect(stored?.analysisError).toMatch(/no cfop stages/i)
    expect(await reanalyseStoredSolves()).toEqual([])
    expect(await reanalyseStoredSolves('next')).toHaveLength(1)
    expect((await repositories.stages.forSolve('solve-1')).length).toBe(1)
  }, 60_000)

  it('clears the mark once the solve analyses', async () => {
    await repositories.solves.put(solve({ analysisError: 'earlier failure' }))

    await reanalyseStoredSolves()

    const stored = await repositories.solves.get('solve-1')
    expect(stored?.analysisError).toBeUndefined()
    expect(stored?.analysisVersion).toBe(ANALYSIS_VERSION)
  }, 60_000)
})
