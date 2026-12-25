import { describe, expect, it } from 'vitest'
import { Alg } from 'cubing/alg'
import { CASE_SETS, cubedexRecords, isCubedexExtraSet, subsetsForSet } from '../components/train/cases/catalogue'
import { LAST_SIX, artStyleFor, isLastSixStyle, isSlotStyle, shownStickers, slotFrom, slotView, type Slot } from './caseArt'
import { lastSixStickers } from './lastSix'
import { caseInWords, caseTitle, stageTitle, subsetTitle } from './caseTitle'
import { patternToFacelets, solvedPattern } from './cubedex/cubeUtils'
import { heldSetup } from './heldSetup'
import { f2lCatalogueRecords, defaultAlgorithms } from './training'
import { f2lCatalogue } from './f2lCatalogue'
import { cmllCases, collCases, toAlgorithmRecord } from './algorithmCatalogue'
import type { AlgorithmRecord } from './models'

const inverse = (algorithm: string) => new Alg(algorithm).invert().toString()

const f2l = f2lCatalogueRecords(f2lCatalogue.map((entry) => ({
  id: `f2l-${entry.slot.toLowerCase()}-${entry.caseNumber}`, name: entry.name, slot: entry.slot, algPool: [entry.algorithm], setup: inverse(entry.algorithm), optimalMoves: 8
})))
const everyCase: AlgorithmRecord[] = [...defaultAlgorithms, ...f2l, ...CASE_SETS.flatMap((set) => (isCubedexExtraSet(set) ? cubedexRecords(set) : []))]

const PIECES = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [5, 10], [7, 19], [3, 37], [1, 46], [23, 12], [21, 41], [50, 39], [48, 14]].map((piece) => piece.sort((left, right) => left - right).join())

describe('case pictures', () => {
  it('draws a different picture for every case of a set', async () => {
    const solved = await solvedPattern()
    const drawn = new Map<string, string[]>()
    for (const record of everyCase) {
      const style = artStyleFor(record.set)
      if (!style || record.id.startsWith('eoll')) continue
      if (isLastSixStyle(style)) {
        const seen = await lastSixStickers(record.setup, style === 'last-six-flips')
        const key = `${record.set} ${[...LAST_SIX.top, ...Object.values(LAST_SIX.sides), ...LAST_SIX.bottom].map((index) => seen[index]).join('')}`
        drawn.set(key, [...(drawn.get(key) ?? []), record.name])
        continue
      }
      const stickers = shownStickers(patternToFacelets(solved.applyAlg(new Alg(heldSetup(record.setup)))), style)
      const view = slotView(slotFrom(record.orientations[0]))
      const cells = [0, 1, 2].flatMap((row) => [0, 1, 2].flatMap((column) => [view.top(row, column), ...(isSlotStyle(style) || row === 0 ? [view.front(row, column), view.right(row, column)] : [])]).concat(view.back(row), view.left(row)))
      const key = `${record.set} ${isSlotStyle(style) ? slotFrom(record.orientations[0]) : ''} ${cells.map((index) => stickers[index]).join('')}`
      drawn.set(key, [...(drawn.get(key) ?? []), record.name])
    }
    const shared = [...drawn.values()].filter((names) => new Set(names).size > 1)
    expect(shared.map((names) => names.join(' = '))).toEqual(['Basic right insert = Sledge insert = F2L 1 - Front Right', 'Basic left insert = F2L 2 - Front Left'])
  }, 60_000)

  it('keeps the stickers of the last six edges on their pieces when slice turns move the centres', async () => {
    const turned = await lastSixStickers('M')
    const { top, sides, bottom } = LAST_SIX
    expect([top[7], sides.front, top[4], top[1], sides.back].map((index) => turned[index])).toEqual(['U', 'F', 'U', 'U', 'B'])
    expect(bottom.map((index) => turned[index])).toEqual(['F', 'D', 'D', 'D', 'B'])
    expect([top[5], sides.right, top[3], sides.left].map((index) => turned[index])).toEqual(['F', 'R', 'F', 'L'])
  })

  it('keeps the stickers of one piece together from every slot it looks at', () => {
    for (const slot of ['FR', 'FL', 'BL', 'BR'] as Slot[]) {
      const { top, front, right, back, left } = slotView(slot)
      for (const piece of [
        [top(2, 2), front(0, 2), right(0, 0)], [top(2, 0), front(0, 0), left(2)], [top(0, 2), right(0, 2), back(2)], [top(0, 0), left(0), back(0)],
        [top(2, 1), front(0, 1)], [top(1, 2), right(0, 1)], [top(0, 1), back(1)], [top(1, 0), left(1)], [front(1, 2), right(1, 0)]
      ]) expect(PIECES, slot).toContain(piece.sort((a, b) => a - b).join())
    }
  })
})

describe('the side a case is seen from', () => {
  it('is the one its algorithm starts from, for every case', async () => {
    const solved = await solvedPattern()
    for (const record of [...everyCase, ...[...collCases, ...cmllCases].map((entry) => toAlgorithmRecord(entry))]) {
      const shown = solved.applyAlg(new Alg(heldSetup(record.setup)))
      expect(shown.patternData.CENTERS.pieces, record.id).toEqual([0, 1, 2, 3, 4, 5])
      expect(shown.applyAlg(new Alg(record.algorithm.replace(/[()]/g, ' '))).experimentalIsSolved({ ignorePuzzleOrientation: true, ignoreCenterOrientation: true }), record.id).toBe(true)
    }
  }, 60_000)
})

describe('case names', () => {
  it('never puts a case number on screen', () => {
    for (const record of everyCase) expect(caseTitle(record.name), record.name).not.toMatch(/\d/)
    for (const set of ['OLLCP', 'ZBLL', 'ZBLS', 'VHLS', 'L6E-EO', 'L6E-EOLR'] as const) for (const subset of subsetsForSet(set, [])) expect(subsetTitle(subset), subset).not.toMatch(/\d/)
    expect([1, 2, 3, 4].map((order) => stageTitle(`F2L ${order}`))).toEqual(['First pair', 'Second pair', 'Third pair', 'Last pair'])
  })

  it('says a real name when there is one and the turns when there is not', () => {
    expect(caseInWords({ name: 'OLL 20 Checkers', algorithm: 'x' })).toBe('Checkers')
    expect(caseInWords({ name: 'Aa Perm', algorithm: 'x' })).toBe('Aa perm')
    expect(caseInWords({ name: 'COLL Sune 3', algorithm: "R U R'" })).toBe("Sune, R U R'")
    expect(caseInWords({ name: 'ZBLL 401', algorithm: "R U R'" })).toBe("R U R'")
    expect(caseInWords({ name: 'My case 3', algorithm: 'x' })).toBe('My case 3')
  })
})
