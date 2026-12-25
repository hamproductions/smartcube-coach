import { Alg } from 'cubing/alg'
import type { KPuzzle } from 'cubing/kpuzzle'
import type { Slot } from '../domain/caseArt'
import { CORNER_SLOTS, EDGE_SLOTS } from '../domain/pieceSlots'
import { mirrored } from '../domain/triggers'

export type Insert = { moves: string; name?: string }

const FRONT_RIGHT: Insert[] = [
  { moves: "R U R'" }, { moves: "R U' R'" }, { moves: "R U2 R'" },
  { moves: "F' U F" }, { moves: "F' U' F" }, { moves: "F' U2 F" },
  { moves: "R' F R F'", name: 'Sledgehammer' }, { moves: "F R' F' R", name: 'Hedgeslammer' }
]
const toLeft = ({ moves, name }: Insert): Insert => ({ moves: mirrored(moves), name: name && `${name}, mirrored` })
// B turns are slow, so the back slots are only filled with the outer side.
const BACK_RIGHT = FRONT_RIGHT.slice(0, 3).map(({ moves }): Insert => ({ moves: mirrored(moves, 'front-back') }))

export const INSERT_SLOTS: Slot[] = ['FR', 'FL', 'BR', 'BL']

export const INSERTS: Record<Slot, Insert[]> = {
  FR: FRONT_RIGHT, FL: FRONT_RIGHT.map(toLeft), BR: BACK_RIGHT, BL: BACK_RIGHT.map(toLeft)
}

/** The top layer as it is drawn, back row first. The empty string is the centre. */
export const TOP_SPOTS = ['UBL', 'UB', 'UBR', 'UL', '', 'UR', 'UFL', 'UF', 'UFR']

export const SPOT_NAMES: Record<string, string> = {
  UBL: 'Back left corner', UB: 'Back edge', UBR: 'Back right corner', UL: 'Left edge',
  UR: 'Right edge', UFL: 'Front left corner', UF: 'Front edge', UFR: 'Front right corner'
}

/** `safe`: untouched, or carried as if only the top turned. `in`: ends in the slot. `loose`: carried on its own. */
export type Fate = { kind: 'safe' | 'in' | 'loose'; to: string; quarters: number }
export type InsertEffect = { fates: Record<string, Fate>; slotsKept: Slot[] }

type Orbit = { permutation: number[]; orientationDelta: number[] }
const orbits = (puzzle: KPuzzle, alg: string) => {
  const data = puzzle.algToTransformation(new Alg(alg)).transformationData as unknown as Record<'CORNERS' | 'EDGES', Orbit>
  return (spot: string) => {
    const corner = CORNER_SLOTS.includes(spot)
    const { permutation, orientationDelta } = corner ? data.CORNERS : data.EDGES
    const names = corner ? CORNER_SLOTS : EDGE_SLOTS
    const landed = permutation.indexOf(names.indexOf(spot))
    return { to: names[landed], twist: orientationDelta[landed] }
  }
}

const SLOT_PIECES: Record<Slot, string[]> = { FR: ['DFR', 'FR'], FL: ['DFL', 'FL'], BR: ['DBR', 'BR'], BL: ['DBL', 'BL'] }

export function insertEffect(puzzle: KPuzzle, moves: string): InsertEffect {
  const after = orbits(puzzle, moves)
  const topTurns = ['', 'U', 'U2', "U'"].map((turn) => orbits(puzzle, turn))
  const same = (left: { to: string; twist: number }, right: { to: string; twist: number }) => left.to === right.to && left.twist === right.twist
  const fates = Object.fromEntries(TOP_SPOTS.filter(Boolean).map((spot): [string, Fate] => {
    const landed = after(spot)
    const quarters = topTurns.findIndex((turn) => same(turn(spot), landed))
    const kind = quarters >= 0 ? 'safe' : landed.to.startsWith('U') ? 'loose' : 'in'
    return [spot, { kind, to: landed.to, quarters }]
  }))
  const slotsKept = INSERT_SLOTS.filter((slot) => SLOT_PIECES[slot].every((piece) => same(after(piece), { to: piece, twist: 0 })))
  return { fates, slotsKept }
}

export type Verdict = 'stays' | 'turns' | 'goes-in' | 'breaks'

/** What an insert does to the pieces on these spots, taken together. */
export function verdict(effect: InsertEffect, spots: string[]): Verdict {
  const fates = spots.map((spot) => effect.fates[spot])
  if (fates.every((fate) => fate.kind === 'safe' && fate.quarters === fates[0].quarters)) return fates[0].quarters ? 'turns' : 'stays'
  return fates.every((fate) => fate.kind === 'in') ? 'goes-in' : 'breaks'
}
