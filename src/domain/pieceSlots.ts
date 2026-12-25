import type { KPattern } from 'cubing/kpuzzle'

/** cubing.js slot order. A piece carries the number of the slot it belongs to. */
export const EDGE_SLOTS = ['UF', 'UR', 'UB', 'UL', 'DF', 'DR', 'DB', 'DL', 'FR', 'FL', 'BR', 'BL']
export const CORNER_SLOTS = ['UFR', 'UBR', 'UBL', 'UFL', 'DFR', 'DFL', 'DBL', 'DBR']

export const slotIndex = (slots: string[], name: string) => slots.findIndex((slot) => slot.length === name.length && [...slot].every((side) => name.includes(side)))

/** The name of the piece that sits in a slot right now. */
export function pieceIn(pattern: KPattern, name: string) {
  const [slots, orbit] = name.length === 2 ? [EDGE_SLOTS, pattern.patternData.EDGES] : [CORNER_SLOTS, pattern.patternData.CORNERS]
  return slots[orbit.pieces[slotIndex(slots, name)]]
}
