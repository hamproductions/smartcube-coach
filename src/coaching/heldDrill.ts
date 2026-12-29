import type { KPuzzle } from 'cubing/kpuzzle'
import { reachesGoal } from '../components/train/cases/caseState'
import { faceTurnsOnly } from '../domain/faceTurnsOnly'
import type { AlgorithmRecord, TrainerAttempt } from '../domain/models'
import { oldestFirst } from '../domain/statistics'
import { countTurns } from '../domain/turnCount'
import { joined } from './rounds'

/** A round of the drill. */
export const FIVE = 5
/** So many cases are practised at once. */
export const HELD_CASES = 8
/** For a solver nothing is known about: the plain inserts, each in a slot where many turn the cube round for it. */
export const PLAIN_INSERTS = ['f2l-fr-3', 'f2l-bl-4', 'f2l-fl-4', 'f2l-br-3', 'f2l-fr-2', 'f2l-bl-1', 'f2l-fl-1', 'f2l-br-2']

export type HeldCase = { record: AlgorithmRecord; /** The solver turned the cube round for it in a solve. */ isFromSolves?: boolean; /** The way shown is one the solver has turned in a solve. */ isOwn: boolean }
export type HeldTry = { success: boolean; isRound: boolean; /** The way was on the screen. */ isHelped: boolean; lookMs: number; ms: number }
export type HeldResult = HeldTry & { id: string; at?: number; caseId: string }

const TOPS = ['', 'U', 'U2', "U'"]
/** Rotations, and the wide turns that take the cube round with them. */
const TURNS_ROUND = /^([xyzudE]|[UD]w)/
/** An own way may be this much longer than the one the app knows. */
const LONGER = 3
const inverse = (moves: string[]) => [...moves].reverse().map((move) => (move.endsWith('2') ? move : move.endsWith("'") ? move.slice(0, -1) : `${move}'`))
/** Turning the top twice at the start is one turn. */
const NET = (top: string, first: string) => TOPS[((TOPS.indexOf(top) + TOPS.indexOf(first)) % 4 + 4) % 4]
const withTop = (top: string, moves: string[]) => {
  if (!top) return moves
  const rest = moves[0]?.[0] === 'U' ? moves.slice(1) : moves
  const net = moves[0]?.[0] === 'U' ? NET(top, moves[0]) : top
  return net ? [net, ...rest] : rest
}

/** The case with a way that needs no turning round: the solver's own quickest one that is not much longer, or else the app's with its rotations folded away. */
export function heldCase(puzzle: KPuzzle, record: AlgorithmRecord, own: string[]): HeldCase {
  const written = record.algorithm.replace(/[()]/g, ' ').replace(/2'/g, '2').split(/\s+/).filter(Boolean)
  const known = written.some((move) => TURNS_ROUND.test(move)) ? joined(faceTurnsOnly(written.join(' ')).moves) : written
  const longest = countTurns(known) + LONGER
  const mine = own.map((way) => way.split(' ')).filter((way) => countTurns(way) <= longest)
    .flatMap((way) => TOPS.map((top) => withTop(top, way)).filter((moves) => reachesGoal(puzzle, record, moves)).slice(0, 1))[0]
  const way = mine ?? known
  return { record: { ...record, algorithm: way.join(' '), setup: inverse(way).join(' ') }, isOwn: mine !== undefined }
}

export const isHeld = ({ success, isRound }: HeldTry) => success && !isRound

/** What the last pair, or the five it ended, came to. `isAgain`: the same pair is on the screen once more. */
export function sayHeld(result: HeldTry, five: boolean[] | undefined, { isOwn, isAgain }: { isOwn: boolean; isAgain: boolean }) {
  const all = five && (five.every(Boolean) ? 'Held still in all five.' : `Turned round or left in ${five.filter((held) => !held).length} of 5. Those come first now.`)
  if (isHeld(result)) return all ?? 'Held still.'
  if (!result.success) return all ?? (isAgain ? 'Once more.' : 'Next one.')
  if (!isAgain) return all ?? 'Turned round. It comes back.'
  return `${all ? all.replace(' Those come first now.', '') : 'Solved, but you turned the cube round.'} Once more, held still.${isOwn ? ' This is your own quickest way.' : ''}`
}

const FROM = 'held-drill'

export function heldAttempt(id: string, record: AlgorithmRecord, result: HeldTry, moves: string[], shownAt: number): TrainerAttempt {
  return {
    id, sessionId: `trainer-${new Date().toISOString().slice(0, 10)}`, caseId: 'pairs-held', caseVersion: 1,
    family: 'inspection', protocol: 'state-success', curriculumMode: 'drill',
    setup: { seed: record.id, generatorId: FROM, generatorVersion: '1', caseId: 'pairs-held', scramble: record.setup, constraintHash: `${Number(result.isRound)}:${Number(result.isHelped)}` },
    input: 'smart-cube', startedAt: shownAt, endedAt: shownAt + result.lookMs + result.ms,
    phaseEvents: [{ phase: 'prompt', at: shownAt, source: 'system' }, { phase: 'execution', at: shownAt + result.lookMs, source: 'cube' }],
    inspectionMs: result.lookMs, executionMs: result.ms, totalMs: result.lookMs + result.ms,
    outcome: result.success ? 'success' : 'incorrect', clean: isHeld(result), answer: moves.join(' '), expectedAnswer: record.algorithm, answerCorrect: result.success,
    hintEvents: [], wrongMoves: 0, divergenceCount: 0, correctionMoveCount: 0, rawEventIds: [], targetSatisfied: isHeld(result),
    dataQuality: { completeMoveStream: true, setupVerifiedByState: false, packetLossSuspected: false, timingUsable: true, notes: [] },
    schemaVersion: 1
  }
}

export function savedHeld(attempts: TrainerAttempt[]): HeldResult[] {
  return oldestFirst(attempts.filter((attempt) => attempt.setup.generatorId === FROM)).map((attempt) => {
    const [isRound, isHelped] = attempt.setup.constraintHash.split(':').map(Number)
    return { id: attempt.id, at: attempt.recordedAt, caseId: attempt.setup.seed, success: attempt.outcome === 'success', isRound: isRound === 1, isHelped: isHelped === 1, lookMs: attempt.inspectionMs ?? 0, ms: attempt.executionMs ?? attempt.totalMs }
  })
}
