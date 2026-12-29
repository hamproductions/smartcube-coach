import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SolveRecord, StageRecord, TrainerAttempt } from '../domain/models'
import { composeSpot } from './compose'
import { pickDemo } from './demo'
import { type Focus, drillFor, goodLevel, isAboutOrder, judgeSolve, losses, readSitting, ruleOf, sayChange, sayLoss, solveCosts, stagesBySolve } from './round'
import { lastDrill, orderDrillDone, subscribeDrill, tellDrill, wantOrderDrill } from './run/savedRun'
import { readRound, type Told } from './useRound'
import { clearDatabase, repositories } from '../storage/database'

const NAMES = ['Cross', 'F2L 1', 'F2L 2', 'F2L 3', 'F2L 4', 'OLL', 'PLL']
const T0 = Date.UTC(2026, 11, 27, 9)
let solves: SolveRecord[] = []
let stages: StageRecord[] = []

/** Seven stages of six turns, 100 ms a turn. `waits[n]` is the wait before stage n, `inside[n]` a stop in the middle of it. `neededTurns` fewer than six make the long way. */
function solve(minute: number, waits: Record<number, number> = {}, inside: Record<number, number> = {}, neededTurns = 6) {
  const id = `s${minute}`
  const at: number[] = []
  let now = 0
  NAMES.forEach((_, stage) => {
    for (let turn = 0; turn < 6; turn += 1) {
      if (at.length) now += turn === 0 ? waits[stage] ?? 200 : turn === 3 ? inside[stage] ?? 100 : 100
      at.push(now)
    }
  })
  const startedAt = T0 + minute * 60_000
  const record = { id, sessionId: 'default', puzzle: '3x3x3', scramble: '', scrambleGenerator: '', startedAt, endedAt: startedAt + now, penalty: 'none', analysisVersion: '', rawEventIds: [], source: 'cube', moves: at.map((_, index) => 'RUFLDB'[index % 6]), moveOffsetsMs: at } as SolveRecord
  solves.push(record)
  stages.push(...NAMES.map((name, stage) => ({
    id: `${id}-${name}`, solveId: id, method: 'cfop', name, startEvent: stage * 6, firstMoveEvent: stage * 6, endEvent: stage * 6 + 5, moveCount: 6, rotationCount: 0, neededTurns,
    recognitionMs: stage > 4 ? waits[stage] ?? 200 : undefined, caseId: name === 'PLL' ? 'pll-gc' : name === 'OLL' ? 'oll-20' : undefined, caseName: name === 'PLL' ? 'Gc' : undefined
  }) as StageRecord))
  return record
}
const costsOf = (record: SolveRecord) => solveCosts(record, stagesBySolve(stages).get(record.id)!)!

beforeEach(() => { solves = []; stages = [] })

describe('what cost most in five solves', () => {
  it('puts each wait where it belongs', () => {
    expect(costsOf(solve(0, { 1: 900 }, { 0: 800 })).costs).toMatchObject({ cross: 800, first: 900, pairs: 600, inside: 0, case: 0 })
    expect(costsOf(solve(1, { 3: 1500 }, { 2: 700, 6: 1200 }))).toMatchObject({ costs: { cross: 0, pairs: 1900, inside: 700, case: 1200 }, worstPair: 3, brokenCase: { id: 'pll-gc' } })
  })

  it('names what keeps happening before a single accident', () => {
    const five = [solve(0, { 3: 2200 }), solve(1, { 3: 2000 }), solve(2), solve(3, { 3: 1900 }), solve(4, {}, { 0: 9000 })].map(costsOf)
    const [top, next] = losses(five, goodLevel([]))
    expect(top).toMatchObject({ kind: 'pairs', shown: 3, pair: 3 })
    expect(next).toMatchObject({ kind: 'cross', shown: 1 })
    expect(sayLoss(top, 5).headline).toBe('The third pair kept you waiting in 3 of 5.')
  })

  it('measures against the solver\'s own good solves once there are enough', () => {
    for (let minute = 0; minute < 40; minute += 1) solve(minute, { 3: 1700 })
    const good = goodLevel(solves.map(costsOf))
    expect(good.pairs).toBe(2100)
    expect(losses([costsOf(solve(60, { 3: 1750 }))], good)).toEqual([])
  })

  it('still names a stop in the cross when it is there in every solve', () => {
    for (let minute = 0; minute < 40; minute += 1) solve(minute, {}, { 0: 1000 })
    const good = goodLevel(solves.map(costsOf))
    expect(losses([60, 61, 62, 63, 64].map((minute) => costsOf(solve(minute, {}, { 0: 1000 }))), good)[0]).toMatchObject({ kind: 'cross', shown: 5 })
  })

  it('calls a pair long by its own algorithm, not by how many turns its case takes', () => {
    const long = costsOf(solve(0, {}, {}, 3))
    for (const stage of stages) stage.neededTurns = 6
    const asTaught = costsOf(solves[0])
    expect([long.costs.long, asTaught.costs.long]).toEqual([3000, 0])
    expect(losses([asTaught], goodLevel([]))).toEqual([])
  })

  it('gives long pairs their reason when a stuck pair keeps coming before an easy one, and sends them to the drill for it', () => {
    const passBy = (record: SolveRecord, pair: number, easy: StageRecord['passedEasy']) => { stages.find((stage) => stage.id === `${record.id}-F2L ${pair}`)!.passedEasy = easy }
    const five = [0, 1, 2, 3, 4].map((minute) => solve(minute, {}, {}, 3))
    passBy(five[0], 2, 'FR')
    const long = { ...goodLevel([]), long: 0 }
    expect(losses(five.map(costsOf), long)[0]).toMatchObject({ kind: 'long', stuckFirst: undefined })
    expect(isAboutOrder(losses(five.map(costsOf), long)[0])).toBe(false)
    passBy(five[3], 1, 'BL')
    const [top] = losses(five.map(costsOf), long)
    expect(top).toMatchObject({ kind: 'long', stuckFirst: 2 })
    expect(sayLoss(top, 5).cue).toContain('In 2 of those 5 you took a stuck pair')
    expect(isAboutOrder(top)).toBe(true)
  })

  it('names the reason only when it is one: in the solves that went the long way, and in a third of them at least', () => {
    const passBy = (record: SolveRecord) => { stages.find((stage) => stage.id === `${record.id}-F2L 2`)!.passedEasy = 'FR' }
    const many = Array.from({ length: 15 }, (_, minute) => solve(minute, {}, {}, 3))
    many.slice(0, 2).forEach(passBy)
    const long = { ...goodLevel([]), long: 0 }
    expect(losses(many.map(costsOf), long)[0]).toMatchObject({ kind: 'long', stuckFirst: undefined })
    many.slice(2, 5).forEach(passBy)
    const [top] = losses(many.map(costsOf), long)
    expect(top).toMatchObject({ kind: 'long', stuckFirst: 5 })
    expect(ruleOf(top)).toBe('Corner and edge both on top goes first.')
    expect(sayLoss(losses(many.slice(0, 5).map(costsOf), long)[0], 5).cue).toMatch(/^Each time you took a stuck pair/)
  })

  it('does not call it broken when the last layer was done with two algorithms', () => {
    const five = [0, 1, 2, 3, 4].map((minute) => solve(minute, {}, { 6: 1200 }))
    expect(sayLoss(losses(five.map(costsOf), goodLevel([]))[0], 5).headline).toBe('Gc perm broke in the middle.')
    for (const stage of stages) if (stage.name === 'PLL') stage.isTwoSteps = true
    const [top] = losses(five.map(costsOf), goodLevel([]))
    expect(sayLoss(top, 5)).toEqual({ headline: 'Gc perm took you two algorithms.', cue: 'One does it, with one look. This is the next one to learn.' })
    expect(drillFor(top)).toEqual({ caseId: 'pll-gc' })
  })

  it('judges a solve on one thing and mentions the rest', () => {
    const verdict = judgeSolve(costsOf(solve(0, { 1: 2000 })), goodLevel([]), 'cross')
    expect(verdict).toMatchObject({ clean: true, headline: 'Cross in one go.', cue: 'You stopped after the cross.' })
  })

  it('has a drill for every kind', () => {
    const plan = (kind: Parameters<typeof sayLoss>[0]['kind'], caseId?: string) => composeSpot({ attempts: [], solves, stages }, drillFor({ kind, ms: 1, shown: 1, caseId }))
    expect(plan('cross').blocks[0].id).toBe('coach:cross-1')
    expect(plan('first').blocks[0].id).toBe('coach:flow-1')
    expect(plan('pairs').blocks[0].id).toBe('coach:flow-2')
    expect(plan('look').blocks[0].kind).toBe('look')
    expect(plan('case', 'pll-gc').blocks[0]).toMatchObject({ kind: 'cases', caseIds: Array(5).fill('pll-gc') })
    expect(plan('long').blocks[0]).toMatchObject({ kind: 'cases', goals: { 'f2l-fr-36': 'short' } })
    expect(plan('inside').blocks[0]).toMatchObject({ kind: 'cases', goals: { 'f2l-stuck-edge-1': 'whole' } })
  })

  it('stays the same drill when it is asked for again and again on one day', () => {
    const attempts: TrainerAttempt[] = []
    const drilled: string[] = []
    for (let round = 0; round < 5; round += 1) {
      const [block] = composeSpot({ attempts, solves, stages }, drillFor({ kind: 'long', ms: 1, shown: 1 })).blocks
      if (block.kind !== 'cases') throw new Error(`turned into ${block.title}`)
      drilled.push([...new Set(block.caseIds)].join())
      for (const [index, caseId] of block.caseIds.entries()) attempts.push({ id: `${round}-${index}`, sessionId: 'coach-x', caseId, clean: true, stops: 0, outcome: 'success', recordedAt: Date.now() - 100_000 + round * 1000 + index } as unknown as TrainerAttempt)
    }
    expect(new Set(drilled).size).toBeGreaterThan(1)
  })
})

describe('the example from the own solves', () => {
  it('stops before the right pair when an earlier one came free', () => {
    const own = solve(0, { 2: 1400 })
    stages = stages.map((stage) => (stage.name === 'F2L 1' ? { ...stage, moveCount: 0, endEvent: stage.startEvent } : stage.name === 'Cross' ? { ...stage, endEvent: 11 } : stage))
    const demo = pickDemo({ solves, stages }, 'flow')!
    expect(demo.caption).toBe('You stop here, before the second pair.')
    expect(own.moveOffsetsMs![demo.from + demo.stopAfter] - own.moveOffsetsMs![demo.from + demo.stopAfter - 1]).toBe(1400)
    solves = []; stages = []
    solve(1, { 3: 1400 })
    const third = pickDemo({ solves, stages }, 'flow')!
    expect(third.trace.joins.map((join) => join.pair)).toEqual([2])
  })
})

describe('a sitting in fives', () => {
  const now = () => solves.at(-1)!.endedAt + 1000

  it('counts from sitting down, and from a drill', () => {
    solve(0); solve(1)
    for (let minute = 100; minute < 107; minute += 1) solve(minute)
    expect(readSitting(solves, now())).toMatchObject({ open: [{ id: 's105' }, { id: 's106' }], round: [{ id: 's100' }, {}, {}, {}, { id: 's104' }] })
    expect(readSitting(solves, now(), solves.at(-3)!.endedAt).open).toHaveLength(2)
    expect(readSitting(solves, now() + 3_600_000).open).toHaveLength(0)
  })

  it('goes from the rule of the day through each solve to the finding, and says afterwards how often it still showed', () => {
    for (let minute = 0; minute < 8; minute += 1) solve(minute, { 1: 1500 })
    const later = T0 + 500 * 60_000
    expect(readRound(solves, stages, undefined, later)).toMatchObject({ step: 'before', loss: { kind: 'first' } })
    solve(500, { 1: 1600 })
    expect(readRound(solves, stages, undefined, now())).toMatchObject({ step: 'solve', clean: false, headline: 'You stopped after the cross.', marks: [false] })
    solve(501); solve(502, { 1: 1600 }); solve(503, { 1: 1600 }); solve(504, { 1: 1600 })
    const round = readRound(solves, stages, undefined, now())
    expect(round).toMatchObject({ step: 'round', headline: 'You stopped after the cross in 4 of 5.', marks: [false, true, false, false, false], change: undefined })
    const drill = { kind: 'first' as const, shown: 4, of: 5, at: now() }
    for (let minute = 510; minute < 515; minute += 1) solve(minute, minute === 512 ? { 1: 1600 } : {})
    expect(readRound(solves, stages, drill, now())).toMatchObject({ step: 'round', change: { good: true, text: 'Less often. You stopped after the cross in 1 of 5. Before the drill: 4 of 5.' } })
    expect(sayChange({ ...drill, shown: 1 }, solves.slice(-5).map(costsOf), goodLevel([])).good).toBe(false)
    const afterBreak = { ...drill, at: solves.at(-3)!.endedAt }
    solve(700); solve(701); solve(702)
    expect(readRound(solves, stages, afterBreak, now())).toMatchObject({ step: 'solve', change: { text: expect.stringContaining('of 5. Before the drill: 4 of 5.') } })
    for (let minute = 703; minute < 705; minute += 1) solve(minute)
    expect(readRound(solves, stages, drill, now())).toMatchObject({ step: 'round', change: undefined })
    for (let minute = 2000; minute < 2005; minute += 1) solve(minute)
    expect(readRound(solves, stages, drill, now())).toMatchObject({ step: 'round', change: undefined })
  })
})

describe('turning the whole cube round', () => {
  const turning = (record: SolveRecord, pairs: number) => {
    record.moves = record.moves.map((move, index) => (index % 2 ? 'U' : move))
    const yawAt = (event: number) => Math.min(pairs, Math.max(0, (event - 5) / 6)) * 90 * Math.PI / 360
    record.gyro = record.moveOffsetsMs!.map((at, event) => [at, 0, 0, Math.sin(yawAt(event)), Math.cos(yawAt(event))])
    record.gyroReference = [0, 0, 0, 1]
    return record
  }
  const view = (told?: Told, drill?: Focus) => readRound(solves, stages, drill, solves.at(-1)!.endedAt + 1000, told)

  it('is said once a day, after a solve, from three pairs on, and stays as long as that solve is the last one', () => {
    turning(solve(0), 2)
    expect(view()).not.toMatchObject({ isAboutRounds: true })
    const first = turning(solve(1), 3)
    const told = { solveId: first.id, at: first.endedAt }
    expect(view()).toMatchObject({ step: 'solve', isAboutRounds: true, headline: 'You turned the whole cube round for 3 of 4 pairs.', marks: [] })
    expect(view(told)).toMatchObject({ isAboutRounds: true })
    turning(solve(2), 4)
    expect(view(told)).not.toMatchObject({ isAboutRounds: true })
    turning(solve(60 * 24), 4)
    expect(view(told)).toMatchObject({ isAboutRounds: true })
  })

  it('waits while a drill is being judged, and until its result was said', () => {
    solve(0)
    const drill: Focus = { kind: 'pairs', shown: 3, of: 5, at: solves[0].endedAt + 1 }
    solve(1); solve(2)
    turning(solve(100), 4)
    expect(view(undefined, drill)).not.toMatchObject({ isAboutRounds: true })
    solve(101)
    turning(solve(102), 4)
    expect(view(undefined, drill)).toMatchObject({ step: 'solve', change: expect.anything() })
    expect(view(undefined, drill)).not.toMatchObject({ isAboutRounds: true })
    turning(solve(103), 4)
    expect(view(undefined, drill)).toMatchObject({ isAboutRounds: true })
  })
})

describe('the drill for the order of pairs', () => {
  it('counts as done with the first cube tried, not with being opened', async () => {
    await clearDatabase()
    await wantOrderDrill({ shown: 3, of: 5 })
    expect(await lastDrill()).toBeUndefined()
    await orderDrillDone()
    const first = await lastDrill()
    expect(first).toMatchObject({ kind: 'order', shown: 3, of: 5 })
    await orderDrillDone()
    expect(await lastDrill()).toEqual(first)
  })

  it('is no longer wanted after the sitting, or once another drill was done', async () => {
    await clearDatabase()
    const today = Date.now()
    const clock = vi.spyOn(Date, 'now').mockReturnValue(today - 60 * 60_000)
    await wantOrderDrill({ shown: 3, of: 5 })
    clock.mockRestore()
    await orderDrillDone()
    expect(await lastDrill()).toBeUndefined()
    await wantOrderDrill({ shown: 3, of: 5 })
    await tellDrill({ kind: 'cross', shown: 2, of: 5 })
    await orderDrillDone()
    expect(await lastDrill()).toMatchObject({ kind: 'cross', shown: 2 })
  })

  it('tells the coach that is already in sight', async () => {
    await clearDatabase()
    const heard: unknown[] = []
    const stop = subscribeDrill(() => { void lastDrill().then((drill) => heard.push(drill?.kind)) })
    await wantOrderDrill({ shown: 3, of: 5 })
    await orderDrillDone()
    stop()
    await tellDrill({ kind: 'cross', shown: 2, of: 5 })
    expect(heard).toEqual(['order'])
  })

  it('trains what the words about the last solve say', () => {
    solve(0)
    const last = solve(1)
    stages.find((stage) => stage.id === `${last.id}-F2L 2`)!.passedEasy = 'FR'
    const view = readRound(solves, stages, { kind: 'order', shown: 3, of: 5, at: T0 - 1 }, T0 + 3 * 60_000)
    expect(view).toMatchObject({ step: 'solve', clean: false, headline: 'You took a stuck pair while an easy one was open.', loss: { kind: 'order', shown: 1 } })
  })
})
