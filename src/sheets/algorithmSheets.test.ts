import { beforeAll, describe, expect, it } from 'vitest'
import { Alg } from 'cubing/alg'
import type { KPattern } from 'cubing/kpuzzle'
import { ollCases, pllCases, toAlgorithmRecord } from '../domain/algorithmCatalogue'
import type { Slot } from '../domain/caseArt'
import { solvedPattern } from '../domain/cubedex/cubeUtils'
import { cubedexSubsetsForCategory } from '../domain/cubedex/defaultAlgs'
import { expandNotation } from '../domain/cubedex/notation'
import { faceTurnsOnly } from '../domain/faceTurnsOnly'
import { chunks } from '../domain/triggers'
import { lastLayerSwaps } from './algorithmArrows'
import { caseState, loadAlgorithmSheet, topShape, type AlgorithmSheetId } from './algorithmGroups'
import { sameTurns, withoutLastHold } from './algorithmTurns'

const SLOTS: Slot[] = ['FR', 'FL', 'BL', 'BR']
let solved: KPattern
beforeAll(async () => { solved = await solvedPattern() })

const sizes = async (sheet: AlgorithmSheetId, slot?: Slot) => Object.fromEntries((await loadAlgorithmSheet(sheet, slot)).groups.map((group) => [group.id, group.records.length]))
const TOP = ['', 'U', 'U2', "U'"]

/** Rearranged by hand from the arrows alone, so a wrong arrow cannot pass. */
function afterArrows(state: KPattern, arrows: Array<{ from: number; to: number; both?: boolean }>) {
  const corners = [8, 2, 0, 6]
  const edges = [7, 5, 1, 3]
  const moved = { CORNERS: [...state.patternData.CORNERS.pieces], EDGES: [...state.patternData.EDGES.pieces] }
  for (const { from, to } of arrows.flatMap((arrow) => (arrow.both ? [arrow, { from: arrow.to, to: arrow.from }] : [arrow]))) {
    const [orbit, cells] = corners.includes(from) ? ['CORNERS', corners] as const : ['EDGES', edges] as const
    moved[orbit][cells.indexOf(to)] = state.patternData[orbit].pieces[cells.indexOf(from)]
  }
  return `${moved.CORNERS} ${moved.EDGES}`
}

describe('algorithm sheets', () => {
  it('puts every case of a set in exactly one group', async () => {
    expect(await sizes('pll')).toEqual({ edges: 4, corners: 3, neighbours: 6, opposite: 4, g: 4 })
    expect(Object.values(await sizes('oll')).reduce((total, count) => total + count, 0)).toBe(57)
    expect(await sizes('coll')).toEqual({ sune: 6, 'anti-sune': 6, u: 6, t: 6, l: 6, pi: 6, h: 4 })
    expect(await sizes('winter')).toEqual({ 'three-up': 1, 'two-up': 6, 'one-up': 12, 'none-up': 8 })
    for (const slot of SLOTS) expect(await sizes('f2l', slot), slot).toEqual({ same: 8, different: 8, 'cross-up': 8, 'edge-in': 6, 'corner-in': 6, 'both-in': 5, ...(slot === 'FR' ? { stuck: 6 } : {}) })
  }, 30_000)

  it('shows an algorithm that solves the picture next to it', async () => {
    const f2lDone = (state: KPattern) => [['CORNERS', [4, 5, 6, 7]], ['EDGES', [4, 5, 6, 7, 8, 9, 10, 11]]].every(([orbit, places]) =>
      (places as number[]).every((place) => state.patternData[orbit as string].pieces[place] === place && state.patternData[orbit as string].orientation[place] === 0))
    for (const [sheet, slots] of [['pll', ['FR']], ['oll', ['FR']], ['coll', ['FR']], ['winter', ['FR']], ['f2l', SLOTS]] as Array<[AlgorithmSheetId, Slot[]]>) for (const slot of slots) {
      for (const record of (await loadAlgorithmSheet(sheet, slot)).groups.flatMap((group) => group.records)) {
        const shown = withoutLastHold(record.algorithm)
        expect(chunks(shown).flatMap((chunk) => chunk.moves).join(' '), record.id).toBe(shown.trim().split(/\s+/).join(' '))
        const end = caseState(solved, record).applyAlg(new Alg(shown))
        expect(end.experimentalIsSolved({ ignorePuzzleOrientation: true, ignoreCenterOrientation: true }), record.id).toBe(true)
        if (sheet === 'winter') expect(f2lDone(caseState(solved, record)), record.id).toBe(false)
      }
    }
  }, 60_000)

  it('sorts PLL by the pieces the arrows move, and the arrows alone solve it', async () => {
    const { groups, arrows } = await loadAlgorithmSheet('pll')
    const names = Object.fromEntries(groups.map((group) => [group.id, group.records.map((record) => record.name.replace(' Perm', '')).join(' ')]))
    expect(names).toEqual({ edges: 'H Ua Ub Z', corners: 'Aa Ab E', neighbours: 'F Ja Jb Ra Rb T', opposite: 'Na Nb V Y', g: 'Ga Gb Gc Gd' })
    const ends = TOP.map((turn) => { const { CORNERS, EDGES } = (turn ? solved.applyMove(turn) : solved).patternData; return `${CORNERS.pieces} ${EDGES.pieces}` })
    for (const record of groups.flatMap((group) => group.records)) expect(ends, record.name).toContain(afterArrows(caseState(solved, record), arrows.get(record.id)!))
    for (const record of groups.find((group) => group.id === 'g')!.records) expect(arrows.get(record.id), record.name).toHaveLength(6)
    expect(lastLayerSwaps(solved)).toEqual({ kind: 'edges', arrows: [] })
  })

  it('gives each OLL the family its own top pattern has upstream', async () => {
    const top = (state: KPattern) => [0, 1, 2, 3].map((turn) => [0, 1, 2, 3].map((index) => `${state.patternData.EDGES.orientation[(index + turn) % 4]}${state.patternData.CORNERS.orientation[(index + turn) % 4]}`).join('')).sort()[0]
    const own = new Map(ollCases.map((entry) => [Number(entry.id.slice(4)), top(caseState(solved, toAlgorithmRecord(entry, 0)))]))
    for (const { name, algorithm } of cubedexSubsetsForCategory('OLL').flatMap((subset) => subset.algorithms)) {
      const turns = expandNotation(algorithm).replace(/[()]/g, '')
      expect(top(caseState(solved, toAlgorithmRecord({ id: '', set: 'OLL', name: '', algorithm: turns }, 0))), name).toBe(own.get(Number(name.match(/^OLL-(\d+)/)![1])))
    }
    const { groups } = await loadAlgorithmSheet('oll')
    const flipped = (id: string) => groups.find((group) => group.id === id)!.records.map((record) => caseState(solved, record).patternData.EDGES.orientation.slice(0, 4).filter(Boolean).length)
    expect(new Set(flipped('dot'))).toEqual(new Set([4]))
    expect(new Set(flipped('cross-done'))).toEqual(new Set([0]))
    expect(groups.find((group) => group.id === 'corners-done')!.records.every((record) => topShape(caseState(solved, record)) === '0000')).toBe(true)
  })

  it('keeps the top edges done in every COLL', async () => {
    for (const record of (await loadAlgorithmSheet('coll')).groups.flatMap((group) => group.records)) expect(caseState(solved, record).patternData.EDGES.orientation.slice(0, 4), record.id).toEqual([0, 0, 0, 0])
  })

  it('counts the winter corners that already face up', async () => {
    const wanted: Record<string, number> = { 'three-up': 3, 'two-up': 2, 'one-up': 1, 'none-up': 0 }
    for (const group of (await loadAlgorithmSheet('winter')).groups) for (const record of group.records) {
      const { pieces, orientation } = caseState(solved, record).patternData.CORNERS
      expect([0, 1, 2, 3].filter((place) => pieces[place] !== 4 && orientation[place] === 0), record.id).toHaveLength(wanted[group.id])
    }
  })
})

describe('reading two algorithms', () => {
  it('knows the same turns under other names, holds and first top turns', () => {
    for (const { algorithm, name } of [...ollCases, ...pllCases]) {
      const turned = faceTurnsOnly(algorithm.replace(/2'/g, '2')).moves.join(' ')
      expect(sameTurns(algorithm, turned), name).toBe(true)
      expect(sameTurns(algorithm, `U y ${algorithm} U'`), name).toBe(true)
    }
  })

  it('tells two different solutions apart', () => {
    expect(sameTurns("R U R' U R U2 R'", "R U2 R' U' R U' R'")).toBe(false)
    expect(ollCases.filter((entry) => sameTurns(entry.algorithm, ollCases[0].algorithm))).toHaveLength(1)
  })

  it('drops only the last turn of the whole cube', () => {
    expect(withoutLastHold("R2' D' R y2'")).toBe("R2' D' R")
    expect(withoutLastHold("x R2 F U2 x'")).toBe("x R2 F U2 x'")
  })
})
