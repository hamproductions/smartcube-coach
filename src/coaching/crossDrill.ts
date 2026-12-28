import type { KPattern } from 'cubing/kpuzzle'
import { puzzles } from 'cubing/puzzles'
import { crossFaceSpecs } from '../domain/crossF2lPractice'
import { moveNames, optimalCrossMoves } from '../domain/crossSolver'
import { readHands } from '../domain/hands/handModel'
import type { AlgorithmRecord, TrainerAttempt } from '../domain/models'
import { generateScramble } from '../domain/scramble'
import { oldestFirst } from '../domain/statistics'
import { countTurns } from '../domain/turnCount'
import { STOP_MS } from './reading'

/** Crosses that take fewer turns than the first hardly happen, and more than the last never in 1,000 solves. */
export const CROSS_TURNS = [3, 4, 5, 6, 7] as const
const FIRST_TURNS = 4
const UP_AFTER = 3
const DOWN_AFTER = 2
const CROSS_EDGES = [4, 5, 6, 7]
const ROUND_THE_BOTTOM = ['', 'D', 'D2', "D'"]
/** Several crosses are often equally short. Judging this many of them by hand feel is enough. */
const COMPARED = 40

export type CrossStart = { setup: string; need: number; shortest: string[] }

const pick = <T,>(from: readonly T[]) => from[Math.floor(Math.random() * from.length)]

async function shorter(pattern: KPattern, need: number, last?: string) {
  const found: Array<{ move: string; pattern: KPattern }> = []
  for (const move of moveNames) {
    if (move[0] === last?.[0]) continue
    const next = pattern.applyMove(move)
    if (await optimalCrossMoves(next) === need - 1) found.push({ move, pattern: next })
  }
  return found
}

async function shortestCrosses(pattern: KPattern, need: number, before: string[] = [], found: string[][] = []) {
  if (need === 0) found.push(before)
  else for (const step of await shorter(pattern, need, before.at(-1))) {
    if (found.length >= COMPARED) break
    await shortestCrosses(step.pattern, need - 1, [...before, step.move], found)
  }
  return found
}

/** The shortest way to the cross at the bottom, and of several the one that sits best in the hands. */
export async function shortestCross(pattern: KPattern): Promise<string[]> {
  const need = await optimalCrossMoves(pattern)
  if (need === undefined) return []
  const ways = (await shortestCrosses(pattern, need)).map((moves) => ({ moves, cost: readHands(moves).cost }))
  return ways.reduce((best, way) => (way.cost < best.cost ? way : best), ways[0])?.moves ?? []
}

export const mixedCube = async (setup: string) => (await puzzles['3x3x3'].kpuzzle()).defaultPattern().applyAlg(setup)

/** After csTimer's easy cross (`getEasyCross` in `src/js/tools/cross.js`): a mixed cube whose cross takes exactly this many turns. */
export async function crossOf(need: number, scramble: () => Promise<string> = generateScramble): Promise<CrossStart> {
  const turns = [await scramble()]
  let pattern = await mixedCube(turns[0])
  let has = await optimalCrossMoves(pattern) ?? 0
  const turn = async (move: string) => {
    turns.push(move)
    pattern = pattern.applyMove(move)
    has = await optimalCrossMoves(pattern) ?? 0
  }
  while (has < need) await turn(pick(moveNames))
  while (has > need) await turn(pick(await shorter(pattern, has)).move)
  return { setup: turns.join(' '), need, shortest: await shortestCross(pattern) }
}

/** The cross as a case, so that it is followed like one, whatever way the cube is held. It is never stored. */
export const crossRecord = ({ setup, need, shortest }: CrossStart): AlgorithmRecord => ({
  id: `cross-${need}`, set: 'Cross', name: 'Cross', algorithm: shortest.join(' '), setup, targetMs: 0, mastery: 0, dueAt: 0, orientations: []
})

const at = (pattern: KPattern, edges: number[]) => edges.filter((edge) => pattern.patternData.EDGES.pieces[edge] === edge && pattern.patternData.EDGES.orientation[edge] === 0).length

export const isCrossDone = (pattern: KPattern) => at(pattern, CROSS_EDGES) === CROSS_EDGES.length

/** How many of the four stand right to each other, wherever the bottom is turned. */
export const edgesIn = (pattern: KPattern) => Math.max(...ROUND_THE_BOTTOM.map((turn) => at(turn ? pattern.applyMove(turn) : pattern, CROSS_EDGES)))

/** How many pairs stand in their slots under a finished cross. */
export const pairsIn = (pattern: KPattern) => {
  const { CORNERS: { pieces, orientation } } = pattern.patternData
  return crossFaceSpecs.D.slots.filter(({ corner, edge }) => pieces[corner] === corner && orientation[corner] === 0 && at(pattern, [edge]) === 1).length
}

/** What came between the cross and the end of the first pair. `waitMs` is the standing before its first side, `sideMs` all the time until then. */
export type PairTry = { waitMs: number; sideMs: number; ms: number; isDone: boolean }
type Turned = { move: string; at: number }

/** Turning the top or the bottom is still looking, as in `readSolve`. `crossedAt` is the last turn of the cross. */
export function readPair(moves: Turned[], crossedAt: number, isDone: boolean): PairTry {
  const side = moves.findIndex(({ move }) => move[0] !== 'U' && move[0] !== 'D')
  const upToSide = side < 0 ? moves : moves.slice(0, side + 1)
  const gaps = upToSide.map(({ at: time }, index) => time - (moves[index - 1]?.at ?? crossedAt))
  return { waitMs: gaps.filter((gap) => gap >= STOP_MS).reduce((sum, gap) => sum + gap, 0), sideMs: (upToSide.at(-1)?.at ?? crossedAt) - crossedAt, ms: (moves.at(-1)?.at ?? crossedAt) - crossedAt, isDone }
}

export type CrossTry = { need: number; turns: number; stops: number; /** Of the four, when it ended. */ edges: number; isDone: boolean; lookMs: number; ms: number; /** The first pair was to follow. */ isWithPair?: boolean; pair?: PairTry }
export type CrossResult = CrossTry & { id: string; at?: number; /** The solver chose how many turns it takes. */ isPicked?: boolean }

export function readTry(moves: Turned[], { need, shownAt, edges, isDone }: { need: number; shownAt: number; edges: number; isDone: boolean }): CrossTry {
  const first = moves[0]?.at ?? shownAt
  return {
    need, edges, isDone,
    turns: countTurns(moves.map(({ move }) => move)),
    stops: moves.slice(1).filter((move, index) => move.at - moves[index].at >= STOP_MS).length,
    lookMs: first - shownAt, ms: (moves.at(-1)?.at ?? first) - first
  }
}

/** The cross in one go, and where the pair belongs to it, straight on into the pair. */
export const isClean = (result: CrossTry) => isInOneGo(result) && (!result.isWithPair || Boolean(result.pair?.isDone && !result.pair.waitMs))

export const isInOneGo = ({ isDone, stops }: Pick<CrossTry, 'isDone' | 'stops'>) => isDone && stops === 0

/** Three planned to the end in a row, and the next one takes a turn more. Two that ran out of plan in a row, and it takes one less. */
export function nextNeed(results: Array<CrossTry & { isPicked?: boolean }>) {
  let need = FIRST_TURNS
  let run = 0
  for (const result of results) {
    if (result.isPicked) continue
    if (result.need !== need) [need, run] = [result.need, 0]
    if (isClean(result)) run = Math.max(0, run) + 1
    else run = result.isDone ? Math.min(0, run) : Math.min(0, run) - 1
    const step = run >= UP_AFTER ? 1 : run <= -DOWN_AFTER ? -1 : 0
    if (!step) continue
    need = Math.min(CROSS_TURNS[CROSS_TURNS.length - 1], Math.max(CROSS_TURNS[0], need + step))
    run = 0
  }
  return need
}

export const CROSS_DRILL = 'cross-drill'

export function crossAttempt(id: string, start: CrossStart, result: CrossTry & { isPicked?: boolean }, moves: string[], shownAt: number): TrainerAttempt {
  const caseId = `cross-${result.isWithPair ? 'pair-' : ''}${start.need}`
  return {
    id, sessionId: `trainer-${new Date().toISOString().slice(0, 10)}`, caseId, caseVersion: 1,
    family: 'inspection', protocol: 'inspection-execution', curriculumMode: 'drill',
    setup: { seed: start.setup, generatorId: CROSS_DRILL, generatorVersion: '1', caseId, scramble: start.setup, constraintHash: [result.need, result.turns, result.stops, result.edges, Number(result.isPicked ?? false), ...(result.isWithPair ? ['pair', ...(result.pair ? [Math.round(result.pair.waitMs), Math.round(result.pair.sideMs), Math.round(result.pair.ms), Number(result.pair.isDone)] : [])] : [])].join(':') },
    input: 'smart-cube', startedAt: shownAt, endedAt: shownAt + result.lookMs + result.ms,
    phaseEvents: [{ phase: 'prompt', at: shownAt, source: 'system' }, { phase: 'execution', at: shownAt + result.lookMs, source: 'cube' }],
    inspectionMs: result.lookMs, executionMs: result.ms, totalMs: result.lookMs + result.ms,
    outcome: result.isDone ? 'success' : 'incorrect', answer: moves.join(' '), expectedAnswer: start.shortest.join(' '), answerCorrect: result.isDone, ...(result.isWithPair ? { clean: isClean(result) } : {}),
    hintEvents: [], wrongMoves: 0, divergenceCount: 0, correctionMoveCount: 0, rawEventIds: [], targetSatisfied: result.isDone,
    dataQuality: { completeMoveStream: true, setupVerifiedByState: false, packetLossSuspected: false, timingUsable: true, notes: [] },
    schemaVersion: 1
  }
}

export function savedCrosses(attempts: TrainerAttempt[]): CrossResult[] {
  return oldestFirst(attempts.filter((attempt) => attempt.setup.generatorId === CROSS_DRILL)).map((attempt) => {
    const [need, turns, stops, edges, picked, , waitMs, sideMs, ms, isPairDone] = attempt.setup.constraintHash.split(':').map(Number)
    const isWithPair = attempt.setup.constraintHash.includes(':pair')
    return { id: attempt.id, at: attempt.recordedAt, need, turns, stops, edges, isPicked: picked === 1, isDone: attempt.outcome === 'success', lookMs: attempt.inspectionMs ?? 0, ms: attempt.executionMs ?? attempt.totalMs, isWithPair, pair: isWithPair && waitMs !== undefined ? { waitMs, sideMs, ms, isDone: isPairDone === 1 } : undefined }
  })
}

const EXTRA = 2
const times = (count: number) => (count === 1 ? 'once' : count === 2 ? 'twice' : `${count} times`)

const sayPair = ({ waitMs, isDone }: PairTry) => (!isDone ? ' The pair was left.' : waitMs ? ` You stood ${(waitMs / 1000).toFixed(1)} s before the pair.` : ' Straight into the pair.')

/** One line about the cross just done. */
export function sayCross(result: CrossTry, next: number) {
  if (!result.isDone) return result.edges === 4 ? 'All four in, only the bottom is turned.' : `${result.edges} of 4 in.`
  const how = isInOneGo(result) ? 'In one go.' : `You stopped ${times(result.stops)}.`
  const long = result.turns >= result.need + EXTRA ? ` ${result.turns} turns, ${result.need} would do.` : ''
  return `${how}${long}${result.pair ? sayPair(result.pair) : ''}${next > result.need ? ` Now ${next} turns.` : ''}`
}
