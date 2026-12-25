import { describe, expect, it } from 'vitest'
import type { Guide, Word } from '../../knowledge/types'
import { SHEETS } from '../../sheets/sheets'
import { caseHeading, everyCase } from './cases/library'
import { findCases, findGuides, findSheets, findWords, tidy } from './search'

const records = everyCase()
const headings = (query: string) => findCases(records, query).map(caseHeading)
const plain = (alg: string) => alg.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()

const guide = (id: string, title: string, line: string, text: string): Guide => ({ id, topic: 'cross', title, line, blocks: [{ kind: 'text', text }], sources: [] })

describe('search', () => {
  it('finds a case by the name cubers use, the exact name first', () => {
    expect(headings('t perm')).toEqual(['T perm'])
    expect(headings('U perm')).toEqual(['Ua perm', 'Ub perm'])
    expect(headings('sune')[0]).toBe('Sune')
  })

  it('finds a set by its name and a slot by its words', () => {
    expect(new Set(findCases(records, 'winter variation').map((record) => record.set))).toEqual(new Set(['WVLS']))
    const slot = findCases(records, 'f2l back left')
    expect(slot.length).toBeGreaterThan(40)
    expect(new Set(slot.map((record) => record.orientations[0]))).toEqual(new Set(['BL']))
  })

  it('finds a case by its turns, however they were typed', () => {
    const wanted = findCases(records, "R U R' U'").map((record) => record.id)
    expect(wanted.length).toBeGreaterThan(20)
    for (const typed of ['R U R\u2019 U\u2019', "(R U R' U')", "RUR'U'", "  R  U R'  U' "]) expect(findCases(records, typed).map((record) => record.id)).toEqual(wanted)
    for (const record of findCases(records, "R U R' U'")) expect(` ${plain(record.algorithm)}`).toContain(" R U R' U'")
  })

  it('puts algorithms that start with the turns first and tells wide turns from plain ones', () => {
    expect(plain(findCases(records, "r U R' U'")[0].algorithm)).toMatch(/^r U R' U'/)
    expect(plain(findCases(records, "R U R' U'")[0].algorithm)).toMatch(/^R U R' U'/)
  })

  it('still finds turns typed in small letters', () => {
    expect(findCases(records, "r u r' u'").length).toBeGreaterThan(20)
  })

  it('says nothing for one letter or for nonsense', () => {
    expect(findCases(records, 'r')).toEqual([])
    expect(findCases(records, 'qqq')).toEqual([])
    expect(tidy('  ')).toBe('')
  })

  it('ranks a guide found by its title above one that only mentions the word', () => {
    const guides = [guide('a', 'Turning slower', 'Turn evenly.', 'Your eyes have time for the cross.'), guide('b', 'Plan the cross', 'See all of it.', 'Look first.')]
    expect(findGuides(guides, 'cross').map((entry) => entry.id)).toEqual(['b', 'a'])
    expect(findGuides(guides, 'cross eyes').map((entry) => entry.id)).toEqual(['a'])
    expect(findGuides(guides, 'nothing')).toEqual([])
  })

  it('finds words by another spelling, and sheets by title', () => {
    const words: Word[] = [{ id: 'auf', word: 'AUF', also: ['adjust U face'], meaning: 'The last turn of the top.' }]
    expect(findWords(words, 'adjust').map((word) => word.id)).toEqual(['auf'])
    expect(findSheets(SHEETS, 'trigger')[0].id).toBe('triggers')
  })
})
