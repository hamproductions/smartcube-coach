import { Alg } from 'cubing/alg'
import type { KPattern } from 'cubing/kpuzzle'
import type { ArtStyle, Slot } from './caseArt'
import { faceTurnsOnly } from './faceTurnsOnly'
import type { AlgorithmRecord } from './models'
import { reorientToSolvedCenters } from './lastLayer'

export type Relatives = {
  /** The case the same turns solve when they are done in a mirror. */
  mirror?: string
  /** The case the same turns solve when they are done from the last to the first. */
  backwards?: string
  /** Cases whose algorithm opens with the same turns. */
  start: string[]
}

const OPENING = 4
const LEFT_RIGHT: Record<string, string> = { R: 'L', L: 'R', U: 'U', D: 'D', F: 'F', B: 'B' }
/** The mirror that stands in the front right slot, so a pair for that slot stays there. */
const THROUGH_SLOT: Record<string, string> = { R: 'F', F: 'R', L: 'B', B: 'L', U: 'U', D: 'D' }

const plain = (alg: string) => alg.replace(/[()]/g, ' ').replace(/2'/g, '2').trim()
const flip = (move: string) => (move.endsWith('2') ? move : move.endsWith("'") ? move.slice(0, -1) : `${move}'`)
const inMirror = (moves: string[], swap: Record<string, string>) => moves.map((move) => flip(`${swap[move[0]]}${move.slice(1)}`))
const undo = (moves: string[]) => [...moves].reverse().map(flip)

const QUARTERS = [0, 1, 2, 3]
const turned = (values: number[], by: number) => values.map((_, index) => values[(index + by) % 4])

/** What a style of picture tells apart, the same from every side and at every turn of the top. */
function topKey(state: KPattern, style: ArtStyle) {
  const corners = state.patternData.CORNERS
  const edges = state.patternData.EDGES
  const top = (values: number[]) => values.slice(0, 4)
  return QUARTERS.flatMap((side) => QUARTERS.map((colour) => {
    const placed = (pieces: number[]) => turned(top(pieces), side).map((piece) => (piece + colour) % 4).join('')
    const facing = (twist: number[]) => turned(top(twist), side).join('')
    return [
      facing(corners.orientation), facing(edges.orientation),
      style === 'orientation' ? '' : placed(corners.pieces),
      style === 'full' ? placed(edges.pieces) : ''
    ].join('|')
  })).sort()[0]
}

function pairKey(state: KPattern, style: ArtStyle) {
  const { CORNERS: corners, EDGES: edges } = state.patternData
  const corner = corners.pieces.indexOf(4)
  const edge = edges.pieces.indexOf(8)
  return QUARTERS.map((by) => {
    const at = (index: number) => (index < 4 ? (index + by) % 4 : index)
    const facing = (orbit: { pieces: number[]; orientation: number[] }) => QUARTERS.map((index) => { const from = (index - by + 4) % 4; return orbit.pieces[from] < 4 ? orbit.orientation[from] : '-' }).join('')
    return [at(corner), corners.orientation[corner], at(edge), edges.orientation[edge], style === 'pair-edges' ? facing(edges) : '', style === 'pair-corners' ? facing(corners) : ''].join('|')
  }).sort()[0]
}

/** The state a run of face turns solves. */
const solvedBy = (solved: KPattern, moves: string[]) => {
  const state = solved.applyAlg(new Alg(undo(moves).join(' ')))
  return reorientToSolvedCenters(state) ?? state
}

/** How the cases of one set belong together. For pair cases every record has to be for the front right slot. */
export function relativesOf(solved: KPattern, records: AlgorithmRecord[], style: ArtStyle, slot?: Slot): Map<string, Relatives> {
  const keyOf = (moves: string[]) => (slot ? pairKey(solvedBy(solved, moves), style) : topKey(solvedBy(solved, moves), style))
  const turns = new Map(records.map((record) => [record.id, faceTurnsOnly(plain(record.algorithm)).moves]))
  const byKey = new Map<string, string>()
  for (const record of records) { const key = keyOf(turns.get(record.id)!); if (!byKey.has(key)) byKey.set(key, record.id) }
  const opening = (record: AlgorithmRecord) => plain(record.algorithm).split(/\s+/).filter((move, index) => index || !/^[Uxyz]/.test(move)).slice(0, OPENING).join(' ')
  const openings = new Map(records.map((record) => [record.id, opening(record)]))
  return new Map(records.map((record) => {
    const moves = turns.get(record.id)!
    return [record.id, {
      mirror: byKey.get(keyOf(inMirror(moves, slot ? THROUGH_SLOT : LEFT_RIGHT))),
      backwards: slot ? undefined : byKey.get(keyOf(undo(moves))),
      start: records.filter((other) => other.id !== record.id && openings.get(other.id) === openings.get(record.id)).map((other) => other.id)
    }]
  }))
}
