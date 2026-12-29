import type { KPattern, KPuzzle } from 'cubing/kpuzzle'
import { Alg } from 'cubing/alg'
import { faceTurns, solverMove } from '../../components/train/cases/caseState'
import { STRAIGHT, throughGrip, type Grip } from '../../components/train/remote/grips'
import type { Pose } from '../../components/train/remote/pose'
import { RemoteRun } from '../../components/train/remote/remoteRun'
import { TRAILING_MS } from '../../device/screenCube'
import { crossProgress } from '../../domain/crossF2lPractice'
import type { AlgorithmRecord, SolveRecord, StageRecord, TrainerAttempt } from '../../domain/models'
import { heldSetup } from '../../domain/heldSetup'
import { LOOK_ID, type Block, type CaseGoal, type SessionPlan } from '../compose'
import { mergeTurns } from '../ownAlgorithm'
import { gradeCase, gradeCross, gradeFlow, gradeLook, gradeSolve, solveTrace, type CaseAim, type Trace, type Verdict } from '../feedback'
import { repAttempt } from './repAttempt'

export type RunPhase = 'grading' | 'ready' | 'turning' | 'solve' | 'finished'

export type RepResult = Verdict & { trace?: Trace; id: string; blockId: string; at: number; caseId: string; totalMs: number; seeMs?: number; turns: number; shortest?: number; shortestCross?: string[]; solveId?: string; goal?: CaseGoal }

export type RunState = {
  phase: RunPhase
  blockIndex: number
  rep: number
  /** The cube on the screen, as the solver holds it: how it was mixed or the case, and the turns since. */
  cube: string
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
  mix(): string[]
  /** The gyroscope of the cube, when it has one. */
  pose?(): Pose | undefined
  /** Another position is on the screen. */
  onShown?(): void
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

const SKIP_TURNS = 4

const mergedTurns = (turns: Turn[]) => turns.reduce<Turn[]>((merged, turn) => {
  const previous = merged.at(-1)
  if (previous && previous.move === turn.move) return [...merged.slice(0, -1), { move: `${turn.move[0]}2`, at: previous.at }]
  return [...merged, turn]
}, [])

export class RunEngine {
  private state: RunState
  private listeners = new Set<() => void>()
  private readonly run: RemoteRun
  private pattern?: KPattern
  private lastTurnAt = Number.NEGATIVE_INFINITY
  private isTrailing = false
  /** How the cube was held when the mixed cube was shown. */
  private grip: Grip = STRAIGHT
  private turns: Turn[] = []
  private recent: string[] = []
  private milestones: Trace['joins'] = []
  private start?: KPattern
  /** The turns that mixed the cube on the screen. */
  private mixed = ''
  private ticket = 0
  private stopped = false

  constructor(readonly plan: SessionPlan, private readonly deps: RunDeps, from?: RunProgress) {
    this.run = new RemoteRun(deps.puzzle, deps.pose)
    this.state = { phase: 'grading', blockIndex: 0, rep: 0, cube: '', results: [], skipped: 0, ...from }
  }

  get snapshot() { return this.state }
  get block(): Block | undefined { return this.plan.blocks[this.state.blockIndex] }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  begin() { this.prepare() }

  /** The connection was gone in the middle of a try. It does not count, and the same one comes again. */
  startOver() {
    if (this.state.phase === 'ready' || this.state.phase === 'turning') this.prepare(true)
  }

  stop() {
    this.stopped = true
    this.ticket += 1
    this.deps.onDrilling(false)
  }

  private set(patch: Partial<RunState>) {
    this.state = { ...this.state, ...patch }
    for (const listener of this.listeners) listener()
  }

  private prepare(isAgain = false) {
    this.ticket += 1
    this.turns = []
    this.recent = []
    this.milestones = []
    const block = this.block
    if (!block) { this.deps.onDrilling(false); this.set({ phase: 'finished', record: undefined }); return }
    if (block.kind === 'solves') {
      this.set({ phase: 'solve', record: undefined, readyAt: undefined, startedAt: undefined })
      this.deps.onDrilling(false)
      return
    }
    this.deps.onDrilling(true)
    const isCase = block.kind === 'cases' || block.kind === 'look'
    const record = isCase ? this.deps.caseRecord(block.caseIds[this.state.rep]) : undefined
    if (isCase && !record) { this.advance(); return }
    this.run.show(record)
    if (record && !this.state.record) this.run.endedBefore(this.lastTurnAt)
    if (!record && !isAgain) this.mixed = this.deps.mix().join(' ')
    const cube = record ? heldSetup(record.setup) : this.mixed
    this.pattern = this.deps.puzzle.defaultPattern().applyAlg(new Alg(cube))
    this.start = this.pattern
    this.isTrailing = true
    if (!record) this.grip = this.pose?.begin() ?? STRAIGHT
    this.deps.onShown?.()
    this.set({ phase: 'ready', record, cube, readyAt: this.deps.now(), startedAt: undefined })
  }

  private get pose() {
    const pose = this.deps.pose?.()
    return pose?.isLive ? pose : undefined
  }

  onTurn(turns: Turn[]) {
    for (const turn of turns) this.turn(turn)
  }

  /** The turns of the real cube move the one on the screen. Where the real one stands is never asked. */
  private turn({ move, at }: Turn) {
    const { phase, record, cube } = this.state
    const still = at - this.lastTurnAt
    this.lastTurnAt = at
    if (this.stopped || (phase !== 'ready' && phase !== 'turning')) return
    const held = solverMove(move, this.deps.rotation)
    if (record) {
      const outcome = this.run.turn(held, at)
      if (outcome === 'trailing') return
      this.follow(held, at)
      if (outcome === 'solved') { this.finishCase(record, at); return }
      if (outcome !== 'turned') { this.skip(); return }
      this.set({ cube: [heldSetup(record.setup), ...((this.pose ? this.run.remote?.turned : this.run.remote?.shown) ?? [])].join(' ') })
      return
    }
    if (this.isTrailing && still < TRAILING_MS) return
    if (!this.turns.length) this.pose?.settle()
    const seen = throughGrip(held, this.grip)
    this.follow(seen, at)
    this.recent = [...this.recent, move].slice(-SKIP_TURNS)
    if (this.recent.length === SKIP_TURNS && this.recent.every((entry) => entry === move)) { this.skip(); return }
    this.pattern = this.pattern?.applyMove(seen)
    this.set({ cube: `${cube} ${seen}` })
    const block = this.block
    if (block?.kind === 'skill' && this.pattern) this.followSkill(this.pattern, block, at)
  }

  private follow(move: string, at: number) {
    this.isTrailing = false
    if (this.state.phase === 'ready') this.set({ phase: 'turning', startedAt: Math.max(at, this.state.readyAt ?? 0) })
    this.turns.push({ move, at })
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
    this.set({ phase: 'grading' })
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
      const grip = this.run.remote?.grip ?? STRAIGHT
      const topTurns = turned.findIndex((turn) => throughGrip(turn.move, grip)[0] !== 'U') - (record.algorithm.trim().startsWith('U') ? 1 : 0)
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

  skipBlock() {
    if (!this.block) return
    this.set({ blockIndex: this.state.blockIndex + 1, rep: 0 })
    this.prepare()
  }

  private advance() {
    const block = this.block
    if (!block) return
    const rep = this.state.rep + 1
    if (rep >= block.reps) this.set({ blockIndex: this.state.blockIndex + 1, rep: 0 })
    else this.set({ rep })
    if (this.block?.kind === 'solves' && this.state.phase === 'solve') return
    this.prepare()
  }
}
