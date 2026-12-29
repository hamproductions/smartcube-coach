import { solveCosts } from './round'
import { describe, expect, it } from 'vitest'
import { Alg } from 'cubing/alg'
import { puzzles } from 'cubing/puzzles'
import { casePattern, patternMeetsGoal } from '../components/train/cases/caseState'
import type { AlgorithmRecord, SolveRecord, StageRecord, TrainerAttempt } from '../domain/models'
import { caseLabel, listed } from './caseNames'
import { composeSession, composeSpot, habitWhy, pickFocus } from './compose'
import { gradeCase, gradeSolve } from './feedback'
import { heldAttempt } from './heldDrill'
import { importAcubemyRows, parseAcubemyExport, type AcubemyRow } from './history/acubemy'
import { countTurns } from '../domain/turnCount'
import { paceTarget } from './form'
import { findLeaks } from './leaks'
import { readRoad } from './road'
import { mergeTurns, ownAlgorithm } from './ownAlgorithm'
import { readableTurns, withSlices } from './readableTurns'
import { caseRecords } from './run/caseRecords'
import { usualLooks } from './run/useCoachRun'
import { caseProgress, dayOf } from './mastery'
import { readSolve, stopsIn } from './reading'
import { cleanToPass, skillProgress } from './skills'
import { caseBoard, daysSincePractice, openingLine, practiceWeek, sessionChanges } from './today'

const DAY = 86_400_000
const NOW = new Date(2026, 11, 25, 12).getTime()

const attempt = (caseId: string, clean: boolean, at: number): TrainerAttempt => ({
  id: `${caseId}-${at}-${Math.random()}`, sessionId: 'coach-2026-12-25', caseId, clean, recordedAt: at, outcome: 'success', family: 'algorithm', targetSatisfied: clean
} as unknown as TrainerAttempt)

const reps = (caseId: string, marks: string, at: number) => [...marks].map((mark, index) => attempt(caseId, mark === '1', at + index * 1000))

const phases = ['cross', 'f2l_pair1', 'f2l_pair2', 'f2l_pair3', 'f2l_pair4', 'oll', 'pll'] as const

function row(id: number, options: { gapBefore?: number | number[]; gapMs?: number; pll?: string; oll?: number; session?: string; slowPll?: number } = {}): AcubemyRow {
  const step = 200
  const stamps: number[] = []
  const value: Record<string, unknown> = {}
  let at = 0
  for (const [index, phase] of phases.entries()) {
    const start = at
    for (let turn = 0; turn < 4; turn += 1) {
      if (index || turn) at += turn === 0 && [options.gapBefore].flat().includes(index) ? options.gapMs ?? 900 : phase === 'pll' && turn === 2 ? options.slowPll ?? step : step
      stamps.push(at)
    }
    value[`${phase}_time`] = at - start
    value[`${phase}_recognition_time`] = 0
    value[`${phase}_execution_time`] = at - start
    value[`${phase}_moves`] = ['R', 'U', "R'", "U'"]
  }
  return {
    solve_id: id, date: new Date(NOW - id * 60_000).toISOString(), total_time: at, scramble: "R U R' U'", session_name: options.session ?? 'Default',
    analysis_type: 'CFOP', raw_solution: Array.from({ length: 28 }, () => 'R').join(' '), raw_timestamps: stamps,
    oll_case_id: options.oll ?? 20, pll_case_name: options.pll ?? 'T', ...value
  } as AcubemyRow
}

describe('acubemy history', () => {
  it('keeps every turn, places the stages on the turns, keeps slow and one-handed solves apart and leaves blindfolded ones out', () => {
    const rows = [row(1), row(2, { session: '3x3 BLD' }), row(3, { oll: -1, pll: 'Solved' })]
    expect(importAcubemyRows([row(4, { session: 'OH' }), row(5, { session: 'Slow Solve' }), row(6, { session: 'Daily Scramble' })]).solves.map((solve) => solve.sessionId)).toEqual(['one-handed', 'slow', 'default'])
    expect(parseAcubemyExport({ solves: rows })).toHaveLength(3)
    expect(parseAcubemyExport({ solves: [{ hello: 1 }] })).toBeUndefined()
    const history = importAcubemyRows(rows)
    expect(history).toMatchObject({ skipped: 1 })
    expect(history.solves.map((solve) => solve.id)).toEqual(['acubemy-1', 'acubemy-3'])
    const stages = history.stages.filter((stage) => stage.solveId === 'acubemy-1')
    expect(stages.map((stage) => [stage.name, stage.startEvent, stage.endEvent])).toEqual([['Cross', 0, 3], ['F2L 1', 4, 7], ['F2L 2', 8, 11], ['F2L 3', 12, 15], ['F2L 4', 16, 19], ['OLL', 20, 23], ['PLL', 24, 27]])
    expect(stages.at(-1)?.caseId).toBe('pll-t')
    expect(stages.at(-2)?.caseId).toBe('oll-21')
    expect(history.stages.filter((stage) => stage.solveId === 'acubemy-3').slice(-2).map((stage) => stage.caseId)).toEqual(['oll-skip', 'pll-skip'])
  })
})

describe('reading a solve', () => {
  const read = (options: Parameters<typeof row>[1]) => {
    const { solves, stages } = importAcubemyRows([row(1, options)])
    return { solve: solves[0], stages, reading: readSolve(solves[0], stages) }
  }

  it('finds the stop before a pair and says which one', () => {
    const { solve, stages, reading } = read({ gapBefore: 3 })
    expect(reading?.pairStops).toEqual([3])
    expect(gradeSolve(solve, stages, 'flow')).toMatchObject({ clean: true, headline: 'Only one stop between pairs.' })
  })

  it('counts the pause after lining the cross up as the stop before the first pair', () => {
    const at = (stage: string, startEvent: number, endEvent: number) => ({ name: stage, startEvent, endEvent, moveCount: endEvent - startEvent + 1 }) as never
    const stages = [at('Cross', 0, 1), at('F2L 1', 2, 6)]
    const solve = { id: 's', moves: ['R', 'F', 'D', 'D', 'R', 'U', 'R'], moveOffsetsMs: [0, 200, 400, 500, 1700, 1900, 2100] }
    expect(readSolve(solve, stages)?.pairStops).toEqual([1])
    expect(readSolve({ ...solve, moves: ['R', 'F', 'D', 'R', 'R', 'U', 'R'] }, stages)?.pairStops).toEqual([])
  })

  it('counts turning the top as looking, and a stop after a side as stopping inside the pair', () => {
    const at = (stage: string, startEvent: number, endEvent: number) => ({ name: stage, startEvent, endEvent, moveCount: endEvent - startEvent + 1 }) as never
    const stages = [at('Cross', 0, 1), at('F2L 1', 2, 8), at('F2L 2', 9, 15)]
    const moves = ['R', 'F', 'U', 'D', 'R', 'D', "R'", 'D', 'R', 'D', 'L', "D'", "L'", 'D', 'D', 'L']
    const gaps = [0, 200, 300, 700, 600, 200, 200, 200, 200, 200, 800, 200, 900, 200, 200, 200]
    const moveOffsetsMs = gaps.map((_, index) => gaps.slice(0, index + 1).reduce((sum, gap) => sum + gap, 0))
    const solve = { id: 's', moves, moveOffsetsMs }
    expect(readSolve(solve, stages)).toMatchObject({ pairWaits: [1600, 1000], pairStops: [1, 2], lookedMs: 2100 })
    expect(solveCosts({ ...solve, penalty: 'none' } as never, stages)?.costs).toMatchObject({ first: 1600, pairs: 1000, inside: 900 })
  })

  it('tells a broken last layer case apart from a slow look', () => {
    const { reading } = read({ slowPll: 900 })
    expect(reading?.pll?.stopsInside).toBe(1)
    expect(gradeCase('pll-aa', [0, 200, 400, 1500], 500, 2000)).toMatchObject({ clean: false, headline: 'Aa perm broke after 3 turns.' })
    expect(gradeCase('pll-aa', [0, 200, 400], 3000, 2000)).toMatchObject({ clean: false, stops: 0 })
  })

  it('measures a stop against the pace being turned', () => {
    expect(stopsIn([0, 200, 400, 1000, 1200])).toEqual([{ after: 3, ms: 600 }])
    expect(stopsIn([0, 450, 900, 1500, 1950])).toEqual([])
  })
})

describe('what the coach picks', () => {
  it('puts the case that costs most first and names why', () => {
    const rows = [...Array.from({ length: 12 }, (_, index) => row(index)), ...Array.from({ length: 6 }, (_, index) => row(100 + index, { pll: 'Aa', slowPll: 1500 }))]
    const { solves, stages } = importAcubemyRows(rows)
    const [first] = findLeaks(solves, stages)
    expect(first).toMatchObject({ caseId: 'pll-aa', kind: 'stops' })
  })

  it('does not blame a case for being long', () => {
    const { solves, stages } = importAcubemyRows([...Array.from({ length: 12 }, (_, index) => row(index)), ...Array.from({ length: 6 }, (_, index) => row(100 + index, { pll: 'Gc' }))])
    const long = stages.map((stage) => (stage.caseId === 'pll-gc' ? { ...stage, moveCount: stage.moveCount * 3, executionMs: stage.executionMs! * 3 } : stage))
    expect(findLeaks(solves, long).map((leak) => leak.caseId)).not.toContain('pll-gc')
  })

  it('reads the solution the solver really uses from the raw turns, in whatever hold it was recorded', async () => {
    const puzzle = await puzzles['3x3x3'].kpuzzle()
    const record = caseRecords(['pll-aa'], []).get('pll-aa')!
    const turned = "D R' B R' F2 R B' R' F2 R2 D'".split(' ')
    const solves = [1, 2, 3].map((id) => ({ id: `s${id}`, endedAt: id, moves: turned }) as never)
    const stages = [1, 2, 3].map((id) => ({ solveId: `s${id}`, caseId: 'pll-aa', startEvent: 0, endEvent: turned.length - 1, moveCount: turned.length, executionMs: 1000 }) as never)
    const own = ownAlgorithm(puzzle, record, solves, stages)
    // Done with two algorithms it is still to be learned, so what was turned is no answer to show.
    expect(ownAlgorithm(puzzle, record, solves, (stages as StageRecord[]).map((stage) => ({ ...stage, isTwoSteps: true })))).toBeUndefined()
    expect(own).toMatchObject({ uses: 3, others: 0 })
    expect(patternMeetsGoal(puzzle, casePattern(puzzle, record).applyAlg(new Alg(own!.algorithm)), 'solved')).toBe(true)
    expect(own?.algorithm).toBe("l' U R' D2 R U' R' D2 R2")
    expect(readableTurns("B U L U' L' B'".split(' ')).moves.join(' ')).toBe("f R U R' U' f'")
    expect(withSlices("r R2 U' R U' R' U2 R U' r' R".split(' ')).join(' ')).toBe("M' R' U' R U' R' U2 R U' M")
    for (const pair of ["r R'", "R2 r", "l L'", "L' l2", "r2 R2", "l' L2"]) {
      const same = puzzle.defaultPattern().applyAlg(new Alg(pair)).isIdentical(puzzle.defaultPattern().applyAlg(new Alg(withSlices(pair.split(' ')).join(' '))))
      expect(same, pair).toBe(true)
    }
    expect(mergeTurns(['R', 'R', 'U', "U'", "F'", "F'"])).toEqual(['R2', 'F2'])
  })

  it('moves a step up after eight clean of ten, and never on fewer', () => {
    expect(skillProgress('flow', reps('coach:flow-1', '1111111', NOW))).toMatchObject({ index: 0, clean: 7 })
    expect(skillProgress('flow', reps('coach:flow-1', '0111011111', NOW))).toMatchObject({ index: 1, clean: 0 })
  })

  it('brings a case back later, closes it after three separate days and reopens nothing the same day', () => {
    const first = reps('pll-aa', '111111', NOW)
    expect(caseProgress(first).get('pll-aa')).toMatchObject({ level: 1, dueAt: dayOf(NOW) + DAY })
    const second = [...first, ...reps('pll-aa', '111', NOW + DAY)]
    expect(caseProgress(second).get('pll-aa')?.level).toBe(2)
    const third = [...second, ...reps('pll-aa', '111', NOW + 5 * DAY)]
    expect(caseProgress(third).get('pll-aa')?.level).toBe(3)
    expect(caseBoard({ solves: [], stages: [], attempts: third }, NOW + 5 * DAY)[0]).toMatchObject({ state: 'closed', label: 'Aa perm' })
  })

  it('says how many clean reps really move a step up when old ones drop out', () => {
    expect(cleanToPass([])).toBe(8)
    expect(cleanToPass([true, true, true, true, true])).toBe(3)
    expect(cleanToPass([true, true, true, true, true, false, false, false, false, false])).toBe(8)
  })

  it('keeps ordinary trainer reps off the board and calls a case broken only when it broke', () => {
    const trainer = { ...attempt('pll-t', true, NOW), sessionId: 'trainer-2026-12-25', clean: undefined }
    const board = caseBoard({ solves: [], stages: [], attempts: [trainer, ...reps('pll-aa', '1', NOW), ...reps('pll-ab', '10', NOW)] }, NOW)
    expect(board.map((entry) => [entry.caseId, entry.note])).toEqual([['pll-aa', 'Needs three in a row'], ['pll-ab', 'Still breaks']])
    expect(openingLine({ attempts: reps('pll-aa', '1', NOW) }, false, NOW)).not.toContain('Done')
  })

  it('closes a case that is drilled every day, counting only the days it was due', () => {
    const daily = Array.from({ length: 6 }, (_, day) => reps('pll-aa', '11111', NOW + day * DAY)).flat()
    expect(caseProgress(daily).get('pll-aa')?.level).toBe(3)
  })

  it('stops counting towards the next step once the last one is passed', () => {
    const passed = [1, 2, 3, 4].flatMap((step) => reps(`coach:flow-${step}`, '11111111', NOW - DAY + step * 100_000))
    const today = reps('coach:flow-4', '111111', NOW)
    const text = sessionChanges(passed, [...passed, ...today], today.map((entry) => ({ caseId: entry.caseId, clean: true, blockId: 'x', at: NOW }) as never))[0].text
    expect(text).toBe('All of F2L without a stop: 6 of 6 clean.')
  })

  it('says what the solver does only when their own solves show it', () => {
    const history = (count: number, gapBefore: number[]) => importAcubemyRows(Array.from({ length: count }, (_, index) => row(index + 1, { gapBefore })))
    const shown = 'In most of your solves you stop at least twice to look for the next pair.'
    expect(habitWhy('flow', { solves: [], stages: [] })).not.toMatch(/your (solves|crosses)|you stop/i)
    expect(habitWhy('cross', { solves: [], stages: [] })).not.toMatch(/your (solves|crosses)|you stop/i)
    expect(habitWhy('flow', history(20, [2, 3]))).toBe(shown)
    expect(habitWhy('flow', history(8, [2, 3]))).not.toBe(shown)
    expect(habitWhy('flow', history(20, [2]))).not.toBe(shown)
  })

  it('answers too many turns with the case that still takes two algorithms', () => {
    const { solves, stages } = importAcubemyRows([...Array.from({ length: 12 }, (_, index) => row(index)), ...Array.from({ length: 6 }, (_, index) => row(100 + index, { pll: 'Aa', slowPll: 1500 }))])
    const twoSteps = stages.map((stage) => (stage.caseId === 'pll-aa' ? { ...stage, isTwoSteps: true } : stage))
    const [block] = composeSpot({ solves, stages: twoSteps, attempts: [] }, { lever: 'turns' }).blocks
    expect(block).toMatchObject({ kind: 'cases', goals: { 'pll-aa': 'whole' } })
    expect(block.why).toContain('you do it with two algorithms, and one is enough')
  })

  it('brings a case back that was begun and still breaks, whatever the list for a new solver says', () => {
    const first = (marks: string, day: number) => composeSession({ solves: [], stages: [], attempts: reps('pll-aa', marks, NOW - DAY) }, 'short', NOW + day * DAY).blocks.find((block) => block.kind === 'cases')
    for (const day of [0, 1, 5]) expect(first('000', day)).toMatchObject({ caseIds: expect.arrayContaining(['pll-aa']) })
    expect(first('111', 0)).toMatchObject({ caseIds: expect.arrayContaining(['pll-aa']) })
    expect(first('111', 0)?.why).toContain('is back to see if it stuck')
  })

  it('takes no drill for pairs into the calendar of the cases', () => {
    const held = heldAttempt('held', { id: 'f2l-fr-3', algorithm: 'R', setup: "R'" } as AlgorithmRecord, { success: true, isRound: false, isHelped: false, lookMs: 500, ms: 900 }, ['R'], 0)
    const attempts = [0, 1, 2].map((index) => ({ ...held, id: `held-${index}`, recordedAt: NOW - DAY + index * 1000 }))
    expect(caseProgress(attempts).size).toBe(0)
    expect(composeSession({ solves: [], stages: [], attempts }, 'short', NOW)).toEqual(composeSession({ solves: [], stages: [], attempts: [] }, 'short', NOW))
  })

  it('asks for a case in one piece first when it still takes two algorithms, however slow it is', () => {
    const { solves, stages } = importAcubemyRows([...Array.from({ length: 12 }, (_, index) => row(index)), ...Array.from({ length: 6 }, (_, index) => row(100 + index, { pll: 'Aa', slowPll: 480 }))])
    const goals = (isTwoSteps: boolean) => {
      const block = composeSession({ solves, stages: stages.map((stage) => (isTwoSteps && stage.caseId === 'pll-aa' ? { ...stage, isTwoSteps } : stage)), attempts: [] }, 'short', NOW).blocks.find((entry) => entry.kind === 'cases')
      return block?.kind === 'cases' ? block.goals?.['pll-aa'] : undefined
    }
    expect([goals(false), goals(true)]).toEqual(['pace', 'whole'])
  })

  it('starts a new solver with cases that come up often, and counts them right', () => {
    const cases = (size: 'short' | 'full') => composeSession({ solves: [], stages: [], attempts: [] }, size, NOW).blocks.find((block) => block.kind === 'cases')!
    expect(cases('short').why).toMatch(/^T perm and T Shape: two to start with/)
    expect(cases('full').why).toContain(': three to start with')
  })

  it('alternates the focus and opens with the pause between pairs', () => {
    expect(pickFocus(skillProgress('cross', []), skillProgress('flow', []))).toBe('flow')
    const after = reps('coach:flow-1', '101', NOW)
    expect(composeSession({ solves: [], stages: [], attempts: after }, 'short', NOW).focus).toBe('cross')
  })
})

describe('the road to sub-10', () => {
  const solve = (id: number, options: { seconds: number; turns: number; pauses: number }): SolveRecord => {
    const pauseMs = options.pauses * 1000
    const step = (options.seconds * 1000 - pauseMs) / (options.turns - 1)
    let at = 0
    const moveOffsetsMs = Array.from({ length: options.turns }, (_, index) => {
      if (index) at += step + (index === 10 ? pauseMs : 0)
      return at
    })
    return { id: `s${id}`, startedAt: NOW - options.seconds * 1000, endedAt: NOW, moves: Array.from({ length: options.turns }, (_, index) => (index % 2 ? 'R' : 'U')), moveOffsetsMs, penalty: 'none' } as unknown as SolveRecord
  }
  const twenty = (options: Parameters<typeof solve>[1]) => Array.from({ length: 20 }, (_, index) => solve(index, options))

  it('says nothing before there is enough to read', () => {
    expect(readRoad(twenty({ seconds: 18, turns: 72, pauses: 7 }).slice(0, 5))).toBeUndefined()
    expect(countTurns(['U', 'U', 'R', 'U', 'U', 'U'])).toBe(4)
  })

  it('names what costs most on the way to the next step and drops it once it is good enough', () => {
    const stopping = readRoad(twenty({ seconds: 18.7, turns: 72, pauses: 7.2 }))!
    expect(stopping.steps.map((step) => step.state)).toEqual(['done', 'now', 'ahead', 'ahead', 'ahead'])
    expect(stopping.lever).toBe('pauses')
    const long = readRoad(twenty({ seconds: 18.7, turns: 84, pauses: 5 }))!
    expect(long.lever).toBe('turns')
    expect(long.checks.find((check) => check.lever === 'pauses')).toMatchObject({ done: true, filled: 5 })
    expect(readRoad(twenty({ seconds: 9.5, turns: 58, pauses: 1.5 }))).toMatchObject({ arrived: true, checks: [] })
  })

  it('asks for one step quicker than usual and never for more than the best algorithm', () => {
    const book = { best: { caseId: 'pll-t', turnMs: 112 }, usual: new Map([['pll-aa', 240], ['pll-y', 113]]) }
    expect(paceTarget(book, 'pll-aa')).toBeCloseTo(204)
    expect(paceTarget(book, 'pll-aa', [150, 150, 150])).toBeCloseTo(128.8)
    expect(paceTarget(book, 'pll-y')).toBeCloseTo(128.8)
  })

  it('does not call a case broken for missing a speed or a short answer', () => {
    const slow = reps('pll-t', '111', NOW - DAY).map((entry) => ({ ...entry, stops: 0 }))
    const today = reps('pll-t', '000', NOW).map((entry) => ({ ...entry, stops: 0 }))
    expect(caseProgress([...slow, ...today]).get('pll-t')).toMatchObject({ level: 1, brokeLast: false })
    const text = (goal: string, stops: number) => sessionChanges(slow, [...slow, ...today], today.map((entry) => ({ caseId: entry.caseId, clean: false, stops, goal, blockId: 'cases', at: NOW }) as never)).map((change) => change.text).join(' ')
    expect(text('pace', 0)).toBe('T perm: in one piece, not quicker yet. Push again next time.')
    expect(text('short', 0)).toContain('still the long way')
    expect(text('whole', 1)).toContain('T perm still breaks.')
    const mixed = (goal: string, marks: boolean[]) => sessionChanges(slow, slow, marks.map((clean) => ({ caseId: 'pll-t', clean, stops: 0, goal, blockId: 'cases', at: NOW }) as never)).map((change) => change.text).join(' ')
    expect(mixed('pace', [true, true, false])).toBe('T perm: quicker some of the time, not yet 3 times in a row.')
    expect(mixed('short', [true, true])).toBe('T perm: in one piece, but not yet 3 times in a row.')
  })

  it('takes the usual look from the newest solves, whatever order they were stored in', () => {
    const solves = Array.from({ length: 1100 }, (_, index) => ({ id: `n${index}`, endedAt: NOW - index }) as never as SolveRecord)
    const stages = solves.map((solve, index) => ({ solveId: solve.id, name: 'PLL', recognitionMs: index < 1000 ? 900 : 3000 }) as never as StageRecord)
    expect(usualLooks({ solves, stages: [...stages.slice(0, 1000), ...stages.slice(1000)] }).PLL).toBeCloseTo(990)
  })

  it('gives another short-way drill once the first ones are closed', () => {
    const ids = (attempts: TrainerAttempt[]) => composeSpot({ solves: [], stages: [], attempts }, { lever: 'turns' }).blocks.flatMap((block) => ('caseIds' in block ? [...new Set(block.caseIds)] : []))
    const first = ids([])
    const closed = first.flatMap((id) => [0, 2, 6].flatMap((day) => reps(id, '111', Date.now() - (6 - day) * DAY)))
    expect(first).toHaveLength(2)
    expect(ids(closed).some((id) => first.includes(id))).toBe(false)
  })

  it('puts the slow-to-spot cases in every session, without the ones seen well this week', () => {
    const plan = (attempts: TrainerAttempt[]) => composeSession({ solves: [], stages: [], attempts }, 'short', NOW).blocks.find((block) => block.kind === 'look')!
    const first = plan([])
    expect(first.kind === 'look' && new Set(first.caseIds).size).toBe(5)
    const seen = first.kind === 'look' ? first.caseIds[0] : ''
    const next = plan([attempt(`coach:look:${seen}`, true, NOW - DAY)])
    expect(next.kind === 'look' && next.caseIds).not.toContain(seen)
    expect(caseProgress([attempt(`coach:look:${seen}`, true, NOW)]).size).toBe(0)
  })
})

describe('what the solver sees', () => {
  it('never shows a bare case number', () => {
    for (const id of ['oll-09', 'f2l-fr-36', 'f2l-stuck-edge-2', 'pll-gc']) expect(caseLabel(id)).not.toMatch(/\d/)
    expect(listed(['Aa perm', 'Kite', 'Kite'])).toBe('Aa perm and Kite')
  })

  it('counts practice days and reports what moved', () => {
    const before = reps('coach:flow-1', '1111111', NOW - DAY)
    const today = [...reps('coach:flow-1', '11', NOW), ...reps('pll-aa', '111', NOW)]
    expect(practiceWeek([...before, ...today], NOW).filter((day) => day.done)).toHaveLength(2)
    expect(daysSincePractice(before, NOW)).toBe(1)
    const results = today.map((entry) => ({ caseId: entry.caseId, clean: entry.clean, blockId: 'x', at: NOW }) as never)
    const text = sessionChanges(before, [...before, ...today], results).map((change) => change.text).join(' ')
    expect(text).toContain('You moved up. Next: two pairs without a stop.')
    expect(text).toContain('Aa perm held together 3 times in a row.')
  })
})
