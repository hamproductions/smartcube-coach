import { Alg } from 'cubing/alg'
import type { KPattern, KPuzzle } from 'cubing/kpuzzle'
import { puzzles } from 'cubing/puzzles'
import { beforeAll, describe, expect, it } from 'vitest'
import { shownStickers } from '../../../domain/caseArt'
import { patternToFacelets } from '../../../domain/cubedex/cubeUtils'
import { heldSetup } from '../../../domain/heldSetup'
import type { AlgorithmRecord } from '../../../domain/models'
import { CASE_SETS, type CaseSet } from '../../train/cases/catalogue'
import { casePattern, tokens } from '../../train/cases/caseState'
import { finishes, otherAlgorithms, sameTurns } from './alternatives'
import { GROUP_STYLE, caseHeading, casesIn, everyCase, findCase, groupsIn, homeSet, near, placeItem, readPlace, setPicture, setSize } from './library'

const TOP = ['', 'U', 'U2', "U'"]
let puzzle: KPuzzle
beforeAll(async () => { puzzle = await puzzles['3x3x3'].kpuzzle() })

const upEdges = (pattern: KPattern) => pattern.patternData.EDGES.orientation.slice(0, 4).filter((flip) => flip === 0).length
const upCorners = (pattern: KPattern) => pattern.patternData.CORNERS.orientation.filter((twist, index) => index < 4 && pattern.patternData.CORNERS.pieces[index] < 4 && twist === 0).length

describe('case library', () => {
  it('opens every case of every set by its id, in one home set', () => {
    const every = everyCase()
    expect(every.length).toBe(new Set(CASE_SETS.flatMap((set) => casesIn(set).map((record) => record.id))).size)
    expect(every.filter((record) => findCase(record.id)?.id !== record.id || !homeSet(record))).toEqual([])
  })

  it('opens the ids other pages link to', () => {
    for (const id of ['pll-t', 'oll-27', 'f2l-fr-4', 'f2l-stuck-edge-1', 'coll-s-1', 'cmll-t-1', 'eoll-line', 'cubedex-zbll-zbll-401']) expect(findCase(id)?.id).toBe(id)
    expect(findCase('oll-99')).toBeUndefined()
    expect(findCase('cubedex-zbll-nothing')).toBeUndefined()
  })

  it('never writes a catalogue number in a heading or a group title', () => {
    expect(everyCase().map(caseHeading).filter((heading) => /\d/.test(heading.replace(/^F2L/, '')))).toEqual([])
    expect(CASE_SETS.flatMap((set) => groupsIn(set)).map((group) => group.title).filter((title) => /\d/.test(title.replace(/^\d corners? already up$/, '')))).toEqual([])
  })

  it('prefers the version of a case the solver stored', () => {
    const own = { ...findCase('pll-t')!, algorithm: "R U R' U'" }
    expect(findCase('pll-t', [own])).toBe(own)
    expect(casesIn('PLL', [own]).filter((record) => record.id === 'pll-t')).toEqual([own])
  })

  it('gives every set and group an address that leads back to it, and a picture', () => {
    for (const set of CASE_SETS) {
      const groups = groupsIn(set)
      expect(groups.reduce((sum, group) => sum + group.records.length, 0)).toBe(setSize(set))
      expect(new Set(groups.map((group) => group.id)).size).toBe(groups.length)
      expect(readPlace(placeItem(set))).toEqual({ set, group: undefined })
      for (const group of groups) expect(readPlace(placeItem(set, group.id))).toEqual({ set, group: group.id })
      expect(setPicture(set)?.setup, set).toBeTruthy()
    }
    expect(readPlace('pll-t')).toBeUndefined()
  })

  it('is right about what each set starts from', () => {
    const patterns = (set: CaseSet) => casesIn(set).map((record) => casePattern(puzzle, record))
    for (const set of ['OCLL', 'COLL', 'ZBLL', 'PLL'] as const) expect(new Set(patterns(set).map(upEdges)), set).toEqual(new Set([4]))
    for (const group of groupsIn('OLL')) {
      const wanted = group.title === 'No edges up' ? 0 : group.title === 'Two edges up' ? 2 : 4
      expect(new Set(group.records.map((record) => upEdges(casePattern(puzzle, record)))), group.title).toEqual(new Set([wanted]))
    }
    for (const group of groupsIn('WVLS')) expect(new Set(group.records.map((record) => upCorners(casePattern(puzzle, record)))), group.title).toEqual(new Set([Number(group.title[0])]))
  })

  it('shows a group by a picture all of its cases share', () => {
    const apart: string[] = []
    for (const [set, style] of Object.entries(GROUP_STYLE)) {
      for (const group of groupsIn(set as CaseSet)) {
        const drawn = (record: AlgorithmRecord) => {
          const start = puzzle.defaultPattern().applyAlg(new Alg(heldSetup(record.setup)))
          return TOP.map((turn) => shownStickers(patternToFacelets(turn ? start.applyMove(turn) : start), style).map((letter) => (style === 'corners' && letter !== 'U' && letter !== '.' ? 's' : letter)).join(''))
        }
        const shared = drawn(group.pictured)
        apart.push(...group.records.filter((record) => !drawn(record).some((picture) => shared.includes(picture))).map((record) => record.id))
      }
    }
    expect(apart).toEqual([])
  })

  it('leaves the case itself out of its neighbours', () => {
    const records = casesIn('OLL')
    for (const id of ['oll-01', 'oll-27', 'oll-57']) {
      const beside = near(records, id)
      expect(beside).toHaveLength(12)
      expect(beside.map((record) => record.id)).not.toContain(id)
    }
    expect(near(casesIn('OCLL'), 'oll-21')).toHaveLength(6)
  })
})

describe('other algorithms', () => {
  it('lists only turns that finish the case, and never the same turns twice', async () => {
    const checked = (['2-Look OLL', 'OLL', 'PLL', 'CMLL', 'F2L'] as const).flatMap((set) => casesIn(set))
    let listed = 0
    const wrong: string[] = []
    for (const record of checked) {
      const others = await otherAlgorithms(puzzle, record)
      listed += others.length
      const start = casePattern(puzzle, record)
      if (others.some((alg) => !finishes(puzzle, record, start.applyAlg(new Alg(tokens(alg).join(' ')))))) wrong.push(record.id)
      if (new Set([record.algorithm, ...others].map(sameTurns)).size !== others.length + 1) wrong.push(`${record.id} twice`)
    }
    expect(wrong).toEqual([])
    expect(listed).toBeGreaterThan(50)
  }, 60_000)

  it('keeps the last pair and the top cross when it lists turns for a COLL case', async () => {
    const record = findCase('coll-s-1')!
    const others = await otherAlgorithms(puzzle, record)
    expect(others.length).toBeGreaterThan(0)
    for (const alg of others) expect(finishes(puzzle, record, casePattern(puzzle, record).applyAlg(new Alg(alg)))).toBe(true)
  })
})
