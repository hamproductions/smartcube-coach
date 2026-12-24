import { beforeAll, describe, expect, it } from 'vitest'
import { Alg } from 'cubing/alg'
import type { KPattern, KPuzzle } from 'cubing/kpuzzle'
import { puzzles } from 'cubing/puzzles'
import { caseDisplay, faceTurns } from '../../components/train/cases/caseState'
import { holdPermutation } from '../../domain/cubeHold'
import { remapMoveForPlayer } from '../../domain/cubedex/smartcubeParity'
import type { TrainerAttempt } from '../../domain/models'
import { composeSession, composeSpot, type Block, type SessionPlan } from '../compose'
import { RUNGS } from '../skills'
import { caseRecords } from './caseRecords'
import { RunEngine, type RepResult } from './engine'
import { mixingTurns } from './setups'

const HOLD = 'x2'
let puzzle: KPuzzle
beforeAll(async () => { puzzle = await puzzles['3x3x3'].kpuzzle() })

const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

const undo = (moves: string[]) => new Alg(moves.join(' ')).invert().toString().replaceAll("2'", '2').split(' ')

function toPhysical(rotation: string) {
  const perm = holdPermutation(rotation)
  const held = Object.fromEntries([...'URFDLB'].map((face) => [remapMoveForPlayer(face, perm)[0], face]))
  return (move: string) => `${held[move[0]]}${move.slice(1)}`
}

class Hands {
  pattern: KPattern
  now = 1000
  results: RepResult[] = []
  attempts: TrainerAttempt[] = []
  drilling: boolean[] = []
  engine: RunEngine
  private physical = toPhysical(HOLD)

  constructor(plan: SessionPlan, ids: string[], seed = 7) {
    this.pattern = puzzle.defaultPattern()
    const records = caseRecords(ids, [])
    const random = seeded(seed)
    this.engine = new RunEngine(plan, {
      puzzle, rotation: HOLD,
      now: () => this.now, wallClock: () => 1_800_000_000_000 + this.now,
      livePattern: () => this.pattern,
      mix: () => mixingTurns(random),
      describe: () => '',
      caseRecord: (id) => records.get(id),
      shortestCross: async () => ({ turns: 5 }),
      onRep: (result, attempt) => { this.results.push(result); this.attempts.push(attempt) },
      onDrilling: (active) => { this.drilling.push(active) },
      usualSeeMs: () => 2000
    })
  }

  async start() { this.engine.begin(); await this.until('setup') }

  async until(phase: string) {
    for (let wait = 0; wait < 400 && this.engine.snapshot.phase !== phase; wait += 1) await new Promise((resolve) => { setTimeout(resolve, 5) })
    expect(this.engine.snapshot.phase).toBe(phase)
  }

  turn(move: string, gap = 200) {
    const quarters = move.endsWith('2') ? [move[0], move[0]] : [move]
    for (const [index, quarter] of quarters.entries()) {
      const real = this.physical(quarter)
      this.now += index ? 100 : gap
      this.pattern = this.pattern.applyMove(real)
      this.engine.onTurn(this.pattern, [{ move: real, at: this.now }])
    }
  }

  setup() { for (const move of this.engine.snapshot.setup!.moves) this.turn(move) }
}

const skill = (id: string, reps: number): SessionPlan => {
  const rung = [...RUNGS.cross, ...RUNGS.flow].find((entry) => entry.id === id)!
  const block: Block = { id, kind: 'skill', rung, reps, title: rung.title, why: '', rule: rung.rule }
  return { size: 'short', focus: rung.skill, headline: '', blocks: [block], minutes: 1 }
}

const cases = (caseIds: string[]): SessionPlan => ({ size: 'spot', focus: 'flow', headline: '', minutes: 1, blocks: [{ id: 'cases', kind: 'cases', caseIds, reps: caseIds.length, title: '', why: '', rule: '' }] })

describe('coached session on a turned cube', () => {
  it('runs a cross drill from turns alone and sees the stop inside it', async () => {
    const hands = new Hands(skill('coach:cross-2', 2), [])
    await hands.start()
    const mix = hands.engine.snapshot.setup!.moves
    hands.setup()
    expect(hands.engine.snapshot.phase).toBe('ready')
    for (const move of undo(mix)) { if (hands.engine.snapshot.phase === 'routing' || hands.results.length) break; hands.turn(move) }
    await hands.until('setup')
    expect(hands.results[0]).toMatchObject({ clean: true, stops: 0, headline: 'In one go.' })

    const from = hands.engine.snapshot.setup!.moves
    hands.setup()
    for (const [index, move] of undo(from).entries()) { if (hands.engine.snapshot.phase === 'routing' || hands.results.length > 1) break; hands.turn(move, index === 3 ? 1400 : 200) }
    await hands.until('finished')
    expect(hands.results[1].clean).toBe(false)
    expect(hands.results[1].headline).toBe('You stopped after 3 turns.')
    expect(hands.attempts).toHaveLength(2)
    expect(hands.attempts[1]).toMatchObject({ caseId: 'coach:cross-2', clean: false, stops: 1 })
    expect(hands.drilling.at(-1)).toBe(false)
  })

  it('counts a flow rep only when the cross and the pairs are in', async () => {
    const hands = new Hands(skill('coach:flow-1', 1), [])
    await hands.start()
    const mix = hands.engine.snapshot.setup!.moves
    hands.setup()
    for (const move of undo(mix)) hands.turn(move)
    await hands.until('finished')
    expect(hands.results[0].clean).toBe(true)
    expect(hands.results[0].trace?.joins[0]?.name ?? 'cross').toBe('cross')
  })

  it('sets every case up in a few turns and closes it on the solved goal, one after another', async () => {
    const ids = ['pll-aa', 'pll-aa', 'oll-20', 'oll-20', 'f2l-stuck-edge-1', 'f2l-stuck-edge-1', 'f2l-fr-36', 'pll-gc']
    const hands = new Hands(cases(ids), ids)
    await hands.start()
    const lengths: number[] = []
    for (const id of ids) {
      await hands.until('setup')
      const { record, setup } = hands.engine.snapshot
      expect(record?.id).toBe(id)
      lengths.push(setup!.moves.length)
      hands.setup()
      expect(hands.engine.snapshot.phase).toBe('ready')
      const { replay, setup: own } = caseDisplay(puzzle, record!)
      const solution = replay.every((move) => /^[URFDLB]/.test(move)) ? replay : undo(own)
      for (const move of faceTurns(solution.join(' '))) hands.turn(move)
    }
    await hands.until('finished')
    expect(hands.results.map((result) => [result.caseId, result.clean])).toEqual(ids.map((id) => [id, true]))
    expect(lengths[1]).toBeLessThanOrEqual(lengths[0])
    expect(lengths[3]).toBeLessThan(16)
  })

  it('gives the way back after a wrong turn and a new setup after several', async () => {
    const hands = new Hands(skill('coach:flow-1', 1), [])
    await hands.start()
    const first = hands.engine.snapshot.setup!.moves
    hands.turn(first[0])
    const wrong = ['U', 'R', 'F'].find((face) => face !== first[1][0] && face !== first[0][0])!
    hands.turn(wrong)
    expect(hands.engine.snapshot.setup).toMatchObject({ offTrack: true, back: [`${wrong}'`] })
    hands.turn(`${wrong}'`)
    expect(hands.engine.snapshot.setup).toMatchObject({ offTrack: false, done: 1 })
    const [second, third] = [wrong, ['L', 'B', 'D'].find((face) => face !== first[1][0])!]
    hands.turn(second)
    hands.turn(third)
    expect(hands.engine.snapshot.setup!.back).toEqual([`${third}'`, `${second}'`])
    hands.turn(`${third}'`)
    expect(hands.engine.snapshot.setup).toMatchObject({ offTrack: true, back: [`${second}'`], moves: first })
    hands.turn(`${second}'`)
    expect(hands.engine.snapshot.setup).toMatchObject({ offTrack: false, done: 1, moves: first })
    for (const face of ['R', 'U', 'F', 'L', 'D', 'B']) if (hands.engine.snapshot.setup?.moves === first) hands.turn(face)
    await hands.until('setup')
    expect(hands.engine.snapshot.setup).toMatchObject({ offTrack: false, done: 0 })
    hands.setup()
    expect(hands.engine.snapshot.phase).toBe('ready')
  })

  it('skips the rep when one side is turned all the way round', async () => {
    const hands = new Hands(skill('coach:flow-1', 2), [])
    await hands.start()
    for (let quarter = 0; quarter < 4; quarter += 1) hands.turn('U')
    await hands.until('setup')
    expect(hands.engine.snapshot).toMatchObject({ rep: 1, skipped: 1 })
    expect(hands.attempts).toHaveLength(0)
  })

  it('composes a session that ends in real solves and a single drill from one case', () => {
    const plan = composeSession({ solves: [], stages: [], attempts: [] }, 'short', 1_800_000_000_000)
    expect(plan.blocks.map((block) => block.kind)).toEqual(['skill', 'cases', 'solves'])
    expect(plan.blocks[0]).toMatchObject({ rung: { id: 'coach:flow-1' } })
    const spot = composeSpot({ attempts: [] }, { caseId: 'pll-aa' })
    expect(spot.blocks).toHaveLength(1)
    expect(spot.blocks[0]).toMatchObject({ kind: 'cases', reps: 5, title: 'Aa perm' })
  })
})
