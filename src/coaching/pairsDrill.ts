import type { KPattern } from 'cubing/kpuzzle'
import { crossFaceSpecs } from '../domain/crossF2lPractice'
import type { AlgorithmRecord, TrainerAttempt } from '../domain/models'
import { generateScramble } from '../domain/scramble'
import { oldestFirst } from '../domain/statistics'
import { countTurns } from '../domain/turnCount'
import { mixedCube, readPair, shortestCross } from './crossDrill'

const SLOTS = crossFaceSpecs.D.slots
const LAST_LAYER = 4
export type OpenPair = { slot: string; /** The names of its corner and its edge, where they belong. */ pieces: [corner: string, edge: string]; isEasy: boolean }

/** The pairs that are not in yet. Easy is one with both pieces on top: nothing has to be dug out first. */
export function openPairs(pattern: KPattern): OpenPair[] {
  const { CORNERS, EDGES } = pattern.patternData
  return SLOTS.flatMap(({ name, corner, edge }) => {
    const [cornerAt, edgeAt] = [CORNERS.pieces.indexOf(corner), EDGES.pieces.indexOf(edge)]
    if (cornerAt === corner && edgeAt === edge && CORNERS.orientation[corner] === 0 && EDGES.orientation[edge] === 0) return []
    return [{ slot: name, pieces: [`D${name}`, name], isEasy: cornerAt < LAST_LAYER && edgeAt < LAST_LAYER }]
  })
}

export type PairsStart = { setup: string }

/** A mixed cube with its cross done and four pairs to go, an easy and a stuck one among them, so that there is something to choose. */
export async function pairsStart(scramble: () => Promise<string> = generateScramble): Promise<PairsStart> {
  for (;;) {
    const mixed = await scramble()
    const cross = await shortestCross(await mixedCube(mixed))
    const setup = [mixed, ...cross].join(' ')
    const open = openPairs(await mixedCube(setup))
    if (open.length === SLOTS.length && open.some(({ isEasy }) => isEasy) && open.some(({ isEasy }) => !isEasy)) return { setup }
  }
}

/** Followed like a case, whatever way the cube is held, until the first pair is in. */
export const pairsRecord = ({ setup }: PairsStart): AlgorithmRecord => ({ id: 'pairs', set: 'Pairs', name: 'Pairs', algorithm: '', setup, targetMs: 0, mastery: 0, dueAt: 0, orientations: [] })

export type Turned = { move: string; at: number }
/** One pair as it was made: what was open when it was begun, and how long the hands stood before its first side. */
export type PairMade = { turns: number; waitMs: number; sideMs: number; isStuck: boolean; /** An easy one that was open instead, and how many turns had been made by then. */ passed?: { pieces: [string, string]; after: number } }
export type PairsTry = { pairs: PairMade[]; isDone: boolean; lookMs: number; ms: number }
export type PairsResult = PairsTry & { id: string; at?: number }

export function readMade(slot: string | undefined, open: OpenPair[], moves: Turned[], startedAt: number, after: number): PairMade {
  const taken = open.find((pair) => pair.slot === slot)
  const easy = open.find(({ isEasy }) => isEasy)
  const { waitMs, sideMs } = readPair(moves, startedAt, true)
  const isStuck = taken !== undefined && !taken.isEasy
  return { turns: countTurns(moves.map(({ move }) => move)), waitMs, sideMs, isStuck, ...(isStuck && easy ? { passed: { pieces: easy.pieces, after } } : {}) }
}

export const passedBy = ({ pairs }: PairsTry) => pairs.filter(({ passed }) => passed).length
export const isEasyFirst = (result: PairsTry) => result.isDone && passedBy(result) === 0

const seconds = (ms: number) => (ms / 1000).toFixed(1)

/** One line about the four pairs just done. */
export function sayPairs(result: PairsTry) {
  if (!result.isDone) return `${result.pairs.length} of 4 pairs in.`
  const missed = passedBy(result)
  const order = missed ? `${missed === 1 ? 'Once' : `${missed} times`} an easy pair was open and you took a stuck one. Tap the cube to see it.` : 'Easy pairs first.'
  return `${order} ${seconds(result.pairs.reduce((sum, { sideMs }) => sum + sideMs, 0))} s before the pairs.`
}

const FROM = 'pairs-drill'

export function pairsAttempt(id: string, { setup }: PairsStart, result: PairsTry, moves: string[], shownAt: number): TrainerAttempt {
  return {
    id, sessionId: `trainer-${new Date().toISOString().slice(0, 10)}`, caseId: 'pairs-order', caseVersion: 1,
    family: 'inspection', protocol: 'state-success', curriculumMode: 'drill',
    setup: { seed: setup, generatorId: FROM, generatorVersion: '1', caseId: 'pairs-order', scramble: setup, constraintHash: result.pairs.map(({ turns, waitMs, sideMs, isStuck, passed }) => [turns, Math.round(waitMs), Math.round(sideMs), Number(isStuck), Number(passed !== undefined)].join(':')).join('/') },
    input: 'smart-cube', startedAt: shownAt, endedAt: shownAt + result.lookMs + result.ms,
    phaseEvents: [{ phase: 'prompt', at: shownAt, source: 'system' }, { phase: 'execution', at: shownAt + result.lookMs, source: 'cube' }],
    inspectionMs: result.lookMs, executionMs: result.ms, totalMs: result.lookMs + result.ms,
    outcome: result.isDone ? 'success' : 'incorrect', clean: isEasyFirst(result), answer: moves.join(' '), answerCorrect: result.isDone,
    hintEvents: [], wrongMoves: 0, divergenceCount: 0, correctionMoveCount: 0, rawEventIds: [], targetSatisfied: result.isDone,
    dataQuality: { completeMoveStream: true, setupVerifiedByState: false, packetLossSuspected: false, timingUsable: true, notes: [] },
    schemaVersion: 1
  }
}

export function savedPairs(attempts: TrainerAttempt[]): PairsResult[] {
  return oldestFirst(attempts.filter((attempt) => attempt.setup.generatorId === FROM)).map((attempt) => ({
    id: attempt.id, at: attempt.recordedAt, isDone: attempt.outcome === 'success', lookMs: attempt.inspectionMs ?? 0, ms: attempt.executionMs ?? attempt.totalMs,
    pairs: attempt.setup.constraintHash.split('/').filter(Boolean).map((part): PairMade => {
      const [turns, waitMs, sideMs, isStuck, isPassed] = part.split(':').map(Number)
      return { turns, waitMs, sideMs, isStuck: isStuck === 1, ...(isPassed ? { passed: { pieces: ['', ''], after: 0 } } : {}) }
    })
  }))
}
