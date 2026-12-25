import { Alg } from 'cubing/alg'
import { KPattern } from 'cubing/kpuzzle'
import { patternToFacelets, solvedPattern } from './cubedex/cubeUtils'
import { heldSetup } from './heldSetup'
import { chunks } from './triggers'

export type Frame = {
  /** The turns that lead here from the frame before. None on the first. */
  moves: string[]
  /** The name of the run, when it is one cubers know. */
  run?: string
  /** One letter for each facelet, or a dot where nothing has changed. Small letters are side stickers of top pieces. */
  stickers: string[]
  /** What the run does to the pairs that were already in. */
  note: string
}

const SLOTS = [
  { name: 'Front right', corner: 4, edge: 8 },
  { name: 'Front left', corner: 5, edge: 9 },
  { name: 'Back left', corner: 6, edge: 11 },
  { name: 'Back right', corner: 7, edge: 10 }
]
const LAST_LAYER = 4
const LONGEST_RUN = 4

/** Facelets in Kociemba order (U R F D L B) by the position they belong to, in cubing.js order. */
const CORNERS = [[8, 9, 20], [2, 45, 11], [0, 36, 47], [6, 18, 38], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]]
const EDGES = [[7, 19], [5, 10], [1, 46], [3, 37], [28, 25], [32, 16], [34, 52], [30, 43], [23, 12], [21, 41], [48, 14], [50, 39]]
const CENTRES = 'ULFRBD'
const CENTRE_FACELETS = [4, 40, 22, 13, 49, 31]
const ROTATIONS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((base) => ['', 'y', 'y2', "y'"].map((turn) => [base, turn].filter(Boolean).join(' ')))

type Orbit = { pieces: number[]; orientation: number[] }

const home = (state: Orbit, reference: Orbit, index: number) => state.pieces[index] === reference.pieces[index] && state.orientation[index] === reference.orientation[index]
const turn = (pattern: KPattern, moves: string) => (moves ? pattern.applyAlg(new Alg(moves)) : pattern)

function allHome(pattern: KPattern, reference: KPattern) {
  const { CORNERS: corners, EDGES: edges } = pattern.patternData
  const from = reference.patternData
  return corners.pieces.every((piece, index) => from.CORNERS.pieces[index] < LAST_LAYER || (piece >= LAST_LAYER && home(corners, from.CORNERS, index)))
    && edges.pieces.every((piece, index) => from.EDGES.pieces[index] < LAST_LAYER || (piece >= LAST_LAYER && home(edges, from.EDGES, index)))
}

function openSlots(pattern: KPattern, reference: KPattern) {
  const { CORNERS: corners, EDGES: edges } = pattern.patternData
  const from = reference.patternData
  const placed = (orbit: Orbit, reference: Orbit, piece: number) => home(orbit, reference, reference.pieces.indexOf(piece))
  return SLOTS.filter(({ corner, edge }) => !placed(corners, from.CORNERS, corner) || !placed(edges, from.EDGES, edge)).map(({ name }) => name)
}

const crossOut = (pattern: KPattern, reference: KPattern) => {
  const from = reference.patternData.EDGES
  return [4, 5, 6, 7].some((piece) => !home(pattern.patternData.EDGES, from, from.pieces.indexOf(piece)))
}

/** Yellow on the last-layer pieces, every colour of a piece that has left its place, and the centres. */
function stickersOf(pattern: KPattern, reference: KPattern, solved: KPattern, sides: boolean) {
  const { CORNERS: corners, EDGES: edges, CENTERS: centres } = pattern.patternData
  const letters = patternToFacelets(new KPattern(pattern.kpuzzle, { ...pattern.patternData, CENTERS: solved.patternData.CENTERS }))
  const shown = [...letters].map(() => '.')
  const paint = (facelets: number[][], orbit: Orbit, from: Orbit) => facelets.forEach((piece, index) => {
    const last = orbit.pieces[index] < LAST_LAYER
    if (!last && home(orbit, from, index)) return
    for (const facelet of piece) {
      if (!last || letters[facelet] === 'U') shown[facelet] = letters[facelet]
      else if (sides) shown[facelet] = letters[facelet].toLowerCase()
    }
  })
  paint(CORNERS, corners, reference.patternData.CORNERS)
  paint(EDGES, edges, reference.patternData.EDGES)
  centres.pieces.forEach((piece, index) => { shown[CENTRE_FACELETS[index]] = CENTRES[piece] })
  return shown
}

/** The runs a hand does in one motion. A long stretch without a known run is cut before a top turn. */
function runsOf(alg: string) {
  return chunks(alg).flatMap(({ moves, trigger }): Array<{ moves: string[]; run?: string }> => {
    if (trigger || moves.length <= LONGEST_RUN) return [{ moves, run: trigger?.name }]
    const parts: string[][] = [[]]
    for (const move of moves) {
      const part = parts.at(-1)!
      if (part.length >= LONGEST_RUN || (part.length >= LONGEST_RUN - 1 && /^[Uu]/.test(move))) parts.push([move])
      else part.push(move)
    }
    return parts.map((part) => ({ moves: part }))
  })
}

const together = (names: string[]) => {
  const text = names.map((name) => name.toLowerCase()).join(' and ')
  return `${text[0].toUpperCase()}${text.slice(1)}`
}

type Out = { slots: string[]; cross: boolean }

function noteFor({ slots: before, cross: crossBefore }: Out, { slots: after, cross }: Out, finished: boolean, pairCase: boolean) {
  if (finished) return pairCase ? 'The pair is in.' : 'Done.'
  const out = after.filter((name) => !before.includes(name))
  const back = before.filter((name) => !after.includes(name))
  const said = [
    back.length && `${together(back)} back in.`,
    out.length && `${together(out)} ${out.length > 1 ? 'come' : 'comes'} out.`,
    !out.length && !back.length && cross !== crossBefore && (cross ? 'Bottom edges come up.' : 'Bottom edges go back.')
  ].filter(Boolean).join(' ')
  return said || (after.length || cross ? 'Still out.' : 'Only the top changes.')
}

/**
 * An algorithm as a run of pictures: the cube after each motion, held the way the hands hold it.
 * `sides` also shows the side colours of the top pieces, for cases that are about where those go.
 */
export async function filmstrip(setup: string, algorithm: string, sides = false): Promise<Frame[]> {
  const solved = await solvedPattern()
  let state = turn(solved, heldSetup(setup))
  let reference = solved
  const read = (): Out => ({ slots: openSlots(state, reference), cross: crossOut(state, reference) })
  let open = read()
  const pairCase = open.slots.length > 0
  const frames: Frame[] = [{ moves: [], stickers: stickersOf(state, reference, solved, sides), note: pairCase ? `${together(open.slots)} ${open.slots.length > 1 ? 'are' : 'is'} open.` : 'Every pair is in.' }]
  const runs = runsOf(algorithm.replace(/2'/g, '2'))
  runs.forEach(({ moves, run }, index) => {
    state = turn(state, moves.join(' '))
    reference = turn(reference, moves.filter((move) => /^[xyz]/.test(move)).join(' '))
    const last = index === runs.length - 1
    if (last && !allHome(state, reference)) reference = ROTATIONS.map((rotation) => turn(solved, rotation)).find((held) => allHome(state, held)) ?? reference
    const now = read()
    frames.push({ moves, run, stickers: stickersOf(state, reference, solved, sides), note: noteFor(open, now, last && !now.slots.length && !now.cross, pairCase) })
    open = now
  })
  return frames
}
