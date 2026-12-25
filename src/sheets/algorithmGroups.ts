import { Alg } from 'cubing/alg'
import type { KPattern } from 'cubing/kpuzzle'
import { caseRecords } from '../coaching/run/caseRecords'
import { cubedexRecords } from '../components/train/cases/catalogue'
import { collCases, ollCases, pllCases, toAlgorithmRecord } from '../domain/algorithmCatalogue'
import type { Slot } from '../domain/caseArt'
import { classifyCaseAttributes, type CaseAttributeSlot } from '../domain/caseAttributes'
import { patternToFacelets, solvedPattern } from '../domain/cubedex/cubeUtils'
import { cubedexSubsetsForCategory } from '../domain/cubedex/defaultAlgs'
import { f2lCatalogue } from '../domain/f2lCatalogue'
import { stuckEdgeRecords } from '../domain/f2lStuckEdge'
import { heldSetup } from '../domain/heldSetup'
import type { AlgorithmRecord } from '../domain/models'
import { lastLayerSwaps, type Arrow, type SwapKind } from './algorithmArrows'

export type AlgorithmSheetId = 'pll' | 'oll' | 'f2l' | 'coll' | 'winter'
/** `jump` is the title cut to what fits in a row of links. */
export type AlgorithmGroup = { id: string; title: string; jump?: string; records: AlgorithmRecord[] }
export type AlgorithmSheetData = { groups: AlgorithmGroup[]; arrows: Map<string, Arrow[]> }

type Shelf = { id: string; title: string; jump?: string }

/** In this order the three columns of the sheet come out about as long as each other. */
const PLL_SHELVES: Record<SwapKind, Shelf> = {
  corners: { id: 'corners', title: 'Corners only' },
  opposite: { id: 'opposite', title: 'Diagonal corners swap' },
  neighbours: { id: 'neighbours', title: 'Adjacent corners swap' },
  edges: { id: 'edges', title: 'Edges only' },
  cycles: { id: 'g', title: 'G perms' }
}

/** Families of the same size follow each other, so two short ones share a row. */
const OLL_SHELVES: Record<string, Shelf> = {
  'Oriented Edges': { id: 'cross-done', title: 'Cross done' },
  Dot: { id: 'dot', title: 'Dot' },
  'Lightning Bolts': { id: 'lightning', title: 'Lightning' },
  'L Shape': { id: 'l', title: 'L shape' },
  Fish: { id: 'fish', title: 'Fish' },
  'Knight Move': { id: 'knight', title: 'Knight move' },
  'P Shape': { id: 'p', title: 'P shape' },
  Awkward: { id: 'awkward', title: 'Awkward' },
  Line: { id: 'line', title: 'Line' },
  'T Shape': { id: 't', title: 'T shape' },
  Square: { id: 'square', title: 'Square' },
  'C Shape': { id: 'c', title: 'C shape' },
  'W Shape': { id: 'w', title: 'W shape' },
  'Oriented Corners': { id: 'corners-done', title: 'Corners done' }
}

const F2L_SHELVES: Shelf[] = [
  { id: 'same', title: 'Both on top, same colour up', jump: 'Same colour up' },
  { id: 'different', title: 'Both on top, different colours up', jump: 'Different colours up' },
  { id: 'cross-up', title: 'Both on top, cross colour up', jump: 'Cross colour up' },
  { id: 'edge-in', title: 'Edge in the slot, corner on top', jump: 'Edge in the slot' },
  { id: 'corner-in', title: 'Corner in the slot, edge on top', jump: 'Corner in the slot' },
  { id: 'both-in', title: 'Both in the slot, wrong way round', jump: 'Both in the slot' },
  { id: 'stuck', title: 'Edge stuck in another slot', jump: 'Stuck edge' }
]

const COLL_SHELVES: Array<Shelf & { like: string }> = [
  { id: 'sune', title: 'Sune', like: 'oll-27' },
  { id: 'anti-sune', title: 'Anti-Sune', like: 'oll-26' },
  { id: 'u', title: 'U', like: 'oll-23' },
  { id: 't', title: 'T', like: 'oll-24' },
  { id: 'l', title: 'L', like: 'oll-25' },
  { id: 'pi', title: 'Pi', like: 'oll-22' },
  { id: 'h', title: 'H', like: 'oll-21' }
]

const WINTER_SHELVES: Array<Shelf & { subset: string }> = [
  { id: 'three-up', title: 'All three other corners face up', subset: '3 Oriented' },
  { id: 'two-up', title: 'Two other corners face up', subset: '2 Oriented' },
  { id: 'one-up', title: 'One other corner faces up', subset: '1 Oriented' },
  { id: 'none-up', title: 'No other corner faces up', subset: '0 Oriented' }
]

const CORNER_CELLS = [8, 2, 0, 6]
const EDGE_CELLS = [7, 5, 1, 3]
const SLOT_PIECES: Record<Slot, { corner: number; edge: number }> = { FR: { corner: 4, edge: 8 }, FL: { corner: 5, edge: 9 }, BL: { corner: 6, edge: 11 }, BR: { corner: 7, edge: 10 } }

export const caseState = (solved: KPattern, record: AlgorithmRecord) => solved.applyAlg(new Alg(heldSetup(record.setup)))

/** Which way the top corners point, the same from all four sides. */
export function topShape(state: KPattern) {
  const twists = state.patternData.CORNERS.orientation.slice(0, 4)
  return [0, 1, 2, 3].map((turn) => [0, 1, 2, 3].map((index) => twists[(index + turn) % 4]).join('')).sort()[0]
}

export function f2lShelf(state: KPattern, slot: Slot): string {
  const where = classifyCaseAttributes(state, slot.toLowerCase() as CaseAttributeSlot)
  if (where.edgePosition === 'wrong_slot') return 'stuck'
  if (where.cornerPosition === 'top' && where.edgePosition === 'top') {
    if (where.cornerOrientation === 'up_down') return 'cross-up'
    const { corner, edge } = SLOT_PIECES[slot]
    const facelets = patternToFacelets(state)
    const up = facelets[CORNER_CELLS[state.patternData.CORNERS.pieces.indexOf(corner)]]
    return up === facelets[EDGE_CELLS[state.patternData.EDGES.pieces.indexOf(edge)]] ? 'same' : 'different'
  }
  if (where.cornerPosition === 'top') return 'edge-in'
  return where.edgePosition === 'top' ? 'corner-in' : 'both-in'
}

function baseRecords(sheet: AlgorithmSheetId, slot: Slot): AlgorithmRecord[] {
  if (sheet === 'pll') return pllCases.map((entry) => toAlgorithmRecord(entry, 0))
  if (sheet === 'oll') return ollCases.map((entry) => toAlgorithmRecord(entry, 0))
  if (sheet === 'coll') return collCases.map((entry) => toAlgorithmRecord(entry, 0))
  if (sheet === 'winter') return cubedexRecords('WVLS', 0)
  const ids = f2lCatalogue.filter((entry) => entry.slot === slot).map((entry) => `f2l-${slot.toLowerCase()}-${entry.caseNumber}`)
  return [...caseRecords(ids, []).values(), ...(slot === 'FR' ? stuckEdgeRecords(0) : [])]
}

/** A stored case with other turns is the solver's own choice. One with the same turns can carry an old setup. */
function withStored(records: AlgorithmRecord[], stored: AlgorithmRecord[]) {
  const kept = new Map(stored.map((record) => [record.id, record]))
  return records.map((record) => {
    const own = kept.get(record.id)
    return own && own.algorithm !== record.algorithm ? own : record
  })
}

const shelve = (shelves: Shelf[], records: AlgorithmRecord[], shelfOf: (record: AlgorithmRecord) => string | undefined): AlgorithmGroup[] =>
  shelves.map(({ id, title, jump }) => ({ id, title, jump, records: records.filter((record) => shelfOf(record) === id) })).filter((group) => group.records.length)

export const ollFamilies = () => new Map<string, string | undefined>(cubedexSubsetsForCategory('OLL').flatMap(({ subset, algorithms }) =>
  algorithms.map(({ name }) => [`oll-${(name.match(/^OLL-(\d+)/)?.[1] ?? '').padStart(2, '0')}`, OLL_SHELVES[subset]?.id] as const)))

export async function loadAlgorithmSheet(sheet: AlgorithmSheetId, slot: Slot = 'FR', stored: AlgorithmRecord[] = []): Promise<AlgorithmSheetData> {
  const solved = await solvedPattern()
  const records = withStored(baseRecords(sheet, slot), stored)
  const arrows = new Map<string, Arrow[]>()
  if (sheet === 'pll') {
    const kinds = new Map<string, string>()
    for (const record of records) {
      const swaps = lastLayerSwaps(caseState(solved, record))
      kinds.set(record.id, PLL_SHELVES[swaps.kind].id)
      arrows.set(record.id, swaps.arrows)
    }
    return { groups: shelve(Object.values(PLL_SHELVES), records, (record) => kinds.get(record.id)), arrows }
  }
  if (sheet === 'oll') {
    const families = ollFamilies()
    return { groups: shelve(Object.values(OLL_SHELVES), records, (record) => families.get(record.id)), arrows }
  }
  if (sheet === 'coll') {
    const likes = new Map<string, AlgorithmRecord>(ollCases.map((entry) => [entry.id, toAlgorithmRecord(entry, 0)]))
    const shapes = new Map(COLL_SHELVES.map(({ id, like }) => [topShape(caseState(solved, likes.get(like)!)), id]))
    return { groups: shelve(COLL_SHELVES, records, (record) => shapes.get(topShape(caseState(solved, record)))), arrows }
  }
  if (sheet === 'winter') {
    const shelves = new Map(WINTER_SHELVES.map(({ id, subset }) => [subset, id]))
    return { groups: shelve(WINTER_SHELVES, records, (record) => shelves.get(record.orientations[0])), arrows }
  }
  return { groups: shelve(F2L_SHELVES, records, (record) => f2lShelf(caseState(solved, record), slot)), arrows }
}
