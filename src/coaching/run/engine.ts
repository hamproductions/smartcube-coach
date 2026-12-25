import type { KPattern, KPuzzle } from 'cubing/kpuzzle'
import { Alg } from 'cubing/alg'
import { faceTurns, goalFor, patternMeetsGoal, solverMove, toHoldFrame } from '../../components/train/cases/caseState'
import { crossProgress } from '../../domain/crossF2lPractice'
import type { AlgorithmRecord, SolveRecord, StageRecord, TrainerAttempt } from '../../domain/models'
import { followScrambleWithPrefixes } from '../../domain/scramble'
import { LOOK_ID, type Block, type CaseGoal, type SessionPlan } from '../compose'
import { mergeTurns } from '../ownAlgorithm'
import { gradeCase, gradeCross, gradeFlow, gradeLook, gradeSolve, solveTrace, type CaseAim, type Trace, type Verdict } from '../feedback'
import { repAttempt } from './repAttempt'
import { setupForCase } from './setups'

export type RunPhase = 'routing' | 'setup' | 'ready' | 'turning' | 'solve' | 'finished'

export type RepResult = Verdict & { trace?: Trace; id: string; blockId: string; at: number; caseId: string; totalMs: number; seeMs?: number; turns: number; shortest?: number; shortestCross?: string[]; solveId?: string; goal?: CaseGoal }

export type RunSetup = { moves: string[]; done: number; offTrack: boolean; back: string[] }

export type RunState = {
  phase: RunPhase
  blockIndex: number
  rep: number
  setup?: RunSetup
  record?: AlgorithmRecord
  readyAt?: number
  startedAt?: number
  last?: RepResult
  results: RepResult[]
  skipped: number
}

export type RunProgress = Pick<RunState, 'blockIndex' | 'rep' | 'results' | 'skipped'>

export type RunDeps = {
  puzzle: KPuzzle
  rotation: string
  now(): number
  wallClock(): number
  livePattern(): KPattern | null
  mix(): string[]
  describe(pattern: KPattern): string
  caseRecord(id: string): AlgorithmRecord | undefined
  shortestCross(from: KPattern): Promise<{ turns: number; moves?: string[] } | undefined>
  onRep(result: RepResult, attempt: TrainerAttempt): void
  onDrilling(active: boolean): void
  usualSeeMs(): number
  lookMs(record: AlgorithmRecord): number
  paceMs(caseId: string): number
}

export type Turn = { move: string; at: number }

const STRAY_LIMIT = 3
const SKIP_TURNS = 4

const inverse = (move: string) => (move.endsWith('2') ? move : move.endsWith("'") ? move[0] : `${move}'`)

const mergedTurns = (turns: Turn[]) => turns.reduce<Turn[]>((merged, turn) => {
  const previous = merged.at(-1)
  if (previous && previous.move === turn.move) return [...merged.slice(0, -1), { move: `${turn.move[0]}2`, at: previous.at }]
  return [...merged, turn]
}, [])

export class RunEngine {
  private state: RunState
  private listeners = new Set<() => void>()
  private prefixes: KPattern[] = []
  private strays: string[] = []
  private turns: Turn[] = []
  private recent: string[] = []
  private milestones: Trace['joins'] = []
  private start?: KPattern
  private ticket = 0
  private stopped = false

  constructor(readonly plan: SessionPlan, private readonly deps: RunDeps, from?: RunProgress) {
    this.state = { phase: 'routing', blockIndex: 0, rep: 0, results: [], skipped: 0, ...from }
  }

  get snapshot() { return this.state }
  get block(): Block | undefined { return this.plan.blocks[this.state.blockIndex] }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  begin() { void this.prepare() }

  stop() {
    this.stopped = true
    this.ticket += 1
    this.deps.onDrilling(false)
  }

  private set(patch: Partial<RunState>) {
    this.state = { ...this.state, ...patch }
    for (const listener of this.listeners) listener()
  }

  private frame(pattern: KPattern) {
    return toHoldFrame(this.deps.puzzle, pattern, this.deps.rotation)
  }

  private live() {
    const pattern = this.deps.livePattern()
    return pattern ? this.frame(pattern) : this.deps.puzzle.defaultPattern()
  }

  private async prepare() {
    const ticket = ++this.ticket
    this.turns = []
    this.recent = []
    this.milestones = []
    this.strays = []
    this.prefixes = []
    const block = this.block
    if (!block) { this.deps.onDrilling(false); this.set({ phase: 'finished', setup: undefined, record: undefined }); return }
    if (block.kind === 'solves') {
      this.set({ phase: 'solve', setup: undefined, record: undefined, readyAt: undefined, startedAt: undefined })
      this.deps.onDrilling(false)
      return
    }
    this.deps.onDrilling(true)
    const record = block.kind === 'cases' || block.kind === 'look' ? this.deps.caseRecord(block.caseIds[this.state.rep]) : undefined
    if ((block.kind === 'cases' || block.kind === 'look') && !record) { this.advance(); return }
    this.set({ phase: 'routing', setup: undefined, record, readyAt: undefined, startedAt: undefined })
    await this.route(ticket, record)
  }

  private async route(ticket: number, record: AlgorithmRecord | undefined) {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const from = this.live()
      const moves = record ? await setupForCase(this.deps.puzzle, record, from) : this.deps.mix()
      if (ticket !== this.ticket || this.stopped) return
      if (!this.live().isIdentical(from)) continue
      this.strays = []
      this.prefixes = [from]
      for (const move of moves) this.prefixes.push(this.prefixes.at(-1)!.applyAlg(new Alg(move)))
      this.set({ phase: 'setup', setup: { moves, done: 0, offTrack: false, back: [] } })
      if (!moves.length) this.arm(from)
      return
    }
  }

  private arm(pattern: KPattern) {
    this.start = pattern
    this.turns = []
    this.recent = []
    this.milestones = []
    this.set({ phase: 'ready', readyAt: this.deps.now(), setup: this.state.setup && { ...this.state.setup, done: this.state.setup.moves.length, offTrack: false, back: [] } })
  }

  onTurn(physical: KPattern, turns: Turn[]) {
    if (this.stopped) return
    const { phase } = this.state
    if (phase === 'solve' || phase === 'finished' || phase === 'routing') return
    const pattern = this.frame(physical)
    const rawMoves = turns.map((turn) => turn.move)
    const at = turns.at(-1)?.at ?? this.deps.now()
    this.recent = [...this.recent, ...rawMoves].slice(-SKIP_TURNS)
    if (this.recent.length === SKIP_TURNS && this.recent.every((move) => move === this.recent[0])) { this.skip(); return }

    if (phase === 'setup') { this.followSetup(pattern, rawMoves); return }
    if (phase === 'ready') this.set({ phase: 'turning', startedAt: Math.max(turns[0]?.at ?? at, this.state.readyAt ?? 0) })
    this.turns.push(...turns.map((turn) => ({ ...turn, move: solverMove(turn.move, this.deps.rotation) })))
    const block = this.block
    if (block?.kind === 'cases' || block?.kind === 'look') {
      const record = this.state.record
      if (record && patternMeetsGoal(this.deps.puzzle, pattern, goalFor(record))) this.finishCase(record, at)
      return
    }
    if (block?.kind === 'skill') this.followSkill(pattern, block, at)
  }

  private followSetup(pattern: KPattern, rawMoves: string[]) {
    const setup = this.state.setup
    if (!setup) return
    const shown = rawMoves.map((move) => solverMove(move, this.deps.rotation))
    const followed = followScrambleWithPrefixes(pattern, this.prefixes, setup.moves)
    if (followed.matched === setup.moves.length) { this.arm(pattern); return }
    if (followed.onTrack) {
      this.strays = []
      this.set({ setup: { ...setup, done: followed.matched ?? setup.done, offTrack: false, back: [] } })
      return
    }
    this.strays = mergeTurns([...this.strays, ...shown])
    const { record } = this.state
    if (record && setup.done === 0 && this.strays.every((move) => move[0] === 'U')) {
      void this.route(++this.ticket, record)
      return
    }
    if (this.strays.length > STRAY_LIMIT) {
      this.set({ phase: 'routing' })
      void this.route(++this.ticket, record)
      return
    }
    this.set({ setup: { ...setup, offTrack: true, back: [...this.strays].reverse().map(inverse) } })
  }

  private followSkill(pattern: KPattern, block: Extract<Block, { kind: 'skill' }>, at: number) {
    const face = crossProgress(pattern)?.find((entry) => entry.face === 'D')
    if (!face) return
    const index = mergedTurns(this.turns).length
    if (face.cross && !this.milestones.length) this.milestones.push({ name: 'cross', index })
    while (face.cross && this.milestones.length - 1 < face.slots.length) this.milestones.push({ name: 'pair', index })
    if (!face.cross || face.slots.length < block.rung.pairs) return
    const from = this.start
    const turned = mergedTurns(this.turns)
    const times = turned.map((turn) => turn.at)
    const rung = block.rung
    if (rung.pairs > 0 || !from) {
      this.finish(gradeFlow(rung, times, this.milestones.filter((entry) => entry.index < times.length)), rung.id, turned, at)
      return
    }
    const ticket = this.ticket
    this.set({ phase: 'routing' })
    void this.deps.shortestCross(from).catch(() => undefined).then((shortest) => {
      if (ticket !== this.ticket || this.stopped) return
      this.finish(gradeCross(rung, times, shortest?.turns), rung.id, turned, at, { shortest: shortest?.turns, shortestCross: shortest?.moves })
    })
  }

  private finishCase(record: AlgorithmRecord, at: number) {
    const block = this.block
    const turned = mergedTurns(this.turns)
    const times = turned.map((turn) => turn.at)
    const seeMs = (this.state.startedAt ?? at) - (this.state.readyAt ?? at)
    if (block?.kind === 'look') {
      const topTurns = turned.findIndex((turn) => turn.move[0] !== 'U') - (record.algorithm.trim().startsWith('U') ? 1 : 0)
      this.finish(gradeLook(record.id, times, topTurns, seeMs, this.deps.lookMs(record)), `${LOOK_ID}${record.id}`, turned, at, { seeMs })
      return
    }
    const aim = this.aim(record)
    this.finish(gradeCase(record.id, times, seeMs, this.deps.usualSeeMs(), aim), record.id, turned, at, { seeMs, goal: aim.goal })
  }

  private aim(record: AlgorithmRecord): CaseAim {
    const goal = (this.block?.kind === 'cases' && this.block.goals?.[record.id]) || 'whole'
    if (goal === 'pace') return { goal, turnMs: this.deps.paceMs(record.id) }
    if (goal === 'short') return { goal, turns: mergeTurns(faceTurns(record.algorithm)).length }
    return { goal: 'whole' }
  }

  private finish(verdict: Verdict, caseId: string, turned: Turn[], at: number, extra: Partial<RepResult> = {}) {
    const wall = this.deps.wallClock()
    const result: RepResult = {
      ...verdict, ...extra, id: `${wall}-${this.state.results.length}`, blockId: this.block!.id, at: wall, caseId,
      totalMs: at - (this.state.startedAt ?? at), turns: turned.length,
      trace: { at: turned.map((turn) => Math.round(turn.at - turned[0].at)), joins: this.milestones.filter((entry) => entry.index < turned.length) }
    }
    const attempt = repAttempt({ result, record: this.state.record, scramble: this.state.record?.setup ?? (this.start ? this.deps.describe(this.start) : ''), moves: turned.map((turn) => turn.move), readyAt: this.state.readyAt ?? at, startedAt: this.state.startedAt ?? at, endedAt: at })
    this.record(result)
    this.deps.onRep(result, attempt)
    this.advance()
  }

  private record(result: RepResult) {
    this.set({ last: result, results: [...this.state.results, result] })
  }

  onSolve(solve: SolveRecord, stages: StageRecord[]) {
    const block = this.block
    if (this.stopped || this.state.phase !== 'solve' || block?.kind !== 'solves') return
    const totalMs = solve.endedAt - solve.startedAt
    const result: RepResult = {
      ...gradeSolve(solve, stages, block.focus), id: solve.id, blockId: block.id, at: this.deps.wallClock(), caseId: `coach:solve-${block.focus}`,
      totalMs, turns: solve.moves.length, solveId: solve.id, trace: solveTrace(solve, stages)
    }
    this.record(result)
    this.deps.onRep(result, repAttempt({ result, scramble: solve.scramble, moves: solve.moves, readyAt: 0, startedAt: 0, endedAt: totalMs }))
    this.advance()
  }

  skip() {
    if (this.state.phase === 'finished') return
    this.set({ skipped: this.state.skipped + 1 })
    this.advance()
  }

  restartRep() {
    if (this.stopped || this.state.phase === 'finished' || this.state.phase === 'solve') return
    void this.prepare()
  }

  skipBlock() {
    if (!this.block) return
    this.set({ blockIndex: this.state.blockIndex + 1, rep: 0 })
    void this.prepare()
  }

  private advance() {
    const block = this.block
    if (!block) return
    const rep = this.state.rep + 1
    if (rep >= block.reps) this.set({ blockIndex: this.state.blockIndex + 1, rep: 0 })
    else this.set({ rep })
    if (this.block?.kind === 'solves' && this.state.phase === 'solve') return
    void this.prepare()
  }
}
