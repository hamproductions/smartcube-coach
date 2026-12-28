import type { KPattern } from 'cubing/kpuzzle'
import { crossFaceSpecs } from './crossF2lPractice'

const SLOTS = crossFaceSpecs.D.slots
const LAST_LAYER = 4
export type OpenPair = { slot: 'FR' | 'FL' | 'BR' | 'BL'; /** The names of its corner and its edge, where they belong. */ pieces: [corner: string, edge: string]; isEasy: boolean }

/** The pairs that are not in yet. Easy is one with both pieces on top: nothing has to be dug out first. */
export function openPairs(pattern: KPattern): OpenPair[] {
  const { CORNERS, EDGES } = pattern.patternData
  return SLOTS.flatMap(({ name, corner, edge }) => {
    const [cornerAt, edgeAt] = [CORNERS.pieces.indexOf(corner), EDGES.pieces.indexOf(edge)]
    if (cornerAt === corner && edgeAt === edge && CORNERS.orientation[corner] === 0 && EDGES.orientation[edge] === 0) return []
    return [{ slot: name as OpenPair['slot'], pieces: [`D${name}`, name] as OpenPair['pieces'], isEasy: cornerAt < LAST_LAYER && edgeAt < LAST_LAYER }]
  })
}
