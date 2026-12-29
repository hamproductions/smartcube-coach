import { Alg } from 'cubing/alg'
import { caseRecords } from '../../../coaching/run/caseRecords'
import { cmllCases, collCases, eollCases, toAlgorithmRecord } from '../../../domain/algorithmCatalogue'
import type { ArtStyle } from '../../../domain/caseArt'
import { caseTitle, hasOwnName, subsetTitle } from '../../../domain/caseTitle'
import { cubedexAllCasesForCategory, cubedexCaseCount } from '../../../domain/cubedex/defaultAlgs'
import { expandNotation } from '../../../domain/cubedex/notation'
import { f2lCatalogue } from '../../../domain/f2lCatalogue'
import type { AlgorithmRecord } from '../../../domain/models'
import { caseSubset, defaultAlgorithms } from '../../../domain/training'
import { CASE_SETS, cubedexIdPrefix, cubedexRecords, isCubedexExtraSet, matchesSet, subsetsForSet, type CaseSet } from '../../train/cases/catalogue'

export type SetInfo = { title: string; line: string; example?: string; sheets: string[] }

export const SET_INFO: Record<CaseSet, SetInfo> = {
  OLL: { title: 'OLL', line: 'Turn the whole top one colour in one go.', example: 'oll-27', sheets: ['oll'] },
  PLL: { title: 'PLL', line: 'Move the last pieces home.', example: 'pll-t', sheets: ['pll', 'pll-two-sides'] },
  '2-Look OLL': { title: 'Two-look OLL', line: 'The top in two steps: edges, then corners.', example: 'eoll-line', sheets: ['oll'] },
  '2-Look PLL': { title: 'Two-look PLL', line: 'The last step in two: corners, then edges.', example: 'pll-ua', sheets: ['pll'] },
  OCLL: { title: 'OCLL', line: 'The top cross is done, but the corners still need turning.', example: 'oll-21', sheets: ['oll'] },
  COLL: { title: 'COLL', line: 'The top cross is done. Turn and place all corners at once.', example: 'coll-s-1', sheets: ['coll'] },
  CMLL: { title: 'CMLL', line: 'For Roux: the four top corners at once, after both blocks.', example: 'cmll-t-1', sheets: [] },
  F2L: { title: 'F2L', line: 'One corner and its edge into their slot.', example: 'f2l-fr-4', sheets: ['f2l'] },
  WVLS: { title: 'Winter variation', line: 'Insert the last pair and make the top all one colour at the same time.', sheets: ['winter'] },
  OLLCP: { title: 'OLLCP', line: 'An OLL that also places the corners.', sheets: [] },
  VHLS: { title: 'VHLS', line: 'Put in the last pair and make the top cross at the same time.', sheets: [] },
  ZBLL: { title: 'ZBLL', line: 'The top cross is done. Finish the cube with one algorithm.', sheets: [] },
  ZBLS: { title: 'ZBLS', line: 'Any last pair, with the top cross made on the way.', sheets: [] },
  'L6E-EO': { title: 'Last six edges, EO', line: 'For Roux: turn the last six edges the right way round.', sheets: [] },
  'L6E-EOLR': { title: 'Last six edges, EOLR', line: 'For Roux: flip the edges and set up the left and right edges at the same time.', sheets: [] }
}

/** Every set that owns cases. The two-look sets and OCLL only pick from these. */
const HOME_SETS = CASE_SETS.filter((set) => set !== 'OCLL' && set !== '2-Look PLL')

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

let plain: AlgorithmRecord[] | undefined
const built = new Map<CaseSet, AlgorithmRecord[]>()

function plainRecords() {
  plain ??= [
    ...defaultAlgorithms,
    ...eollCases.map((entry) => toAlgorithmRecord(entry)),
    ...collCases.map((entry) => toAlgorithmRecord(entry)),
    ...cmllCases.map((entry) => toAlgorithmRecord(entry)),
    ...caseRecords(f2lCatalogue.map((entry) => `f2l-${entry.slot.toLowerCase()}-${entry.caseNumber}`), []).values()
  ]
  return plain
}

function builtIn(set: CaseSet) {
  const known = built.get(set)
  if (known) return known
  const records = isCubedexExtraSet(set) ? cubedexRecords(set) : plainRecords().filter((record) => matchesSet(record, set))
  built.set(set, records)
  return records
}

/** The cases of a set. Stored records carry the solver's own choice of algorithm, so they win. */
export function casesIn(set: CaseSet, stored: AlgorithmRecord[] = []): AlgorithmRecord[] {
  const own = new Map(stored.filter((record) => matchesSet(record, set)).map((record) => [record.id, record]))
  const records = builtIn(set).map((record) => own.get(record.id) ?? record)
  const known = new Set(records.map((record) => record.id))
  return [...records, ...[...own.values()].filter((record) => !known.has(record.id))]
}

export function everyCase(stored: AlgorithmRecord[] = []): AlgorithmRecord[] {
  const all = new Map<string, AlgorithmRecord>()
  for (const set of HOME_SETS) for (const record of casesIn(set, stored)) if (!all.has(record.id)) all.set(record.id, record)
  return [...all.values()]
}

/** Builds one set at a time so typing never waits for all of them. */
export async function buildEverySet(stopped: () => boolean) {
  for (const set of HOME_SETS) {
    await new Promise((resolve) => window.setTimeout(resolve))
    if (stopped()) return
    builtIn(set)
  }
}

export const setSize = (set: CaseSet) => (isCubedexExtraSet(set) ? cubedexCaseCount(set) : builtIn(set).length)

export function homeSet(record: AlgorithmRecord): CaseSet | undefined {
  return HOME_SETS.find((set) => matchesSet(record, set))
}

export function findCase(id: string, stored: AlgorithmRecord[] = []): AlgorithmRecord | undefined {
  const found = stored.find((record) => record.id === id)
  if (found) return found
  const set = HOME_SETS.find((entry) => isCubedexExtraSet(entry) && id.startsWith(cubedexIdPrefix(entry)))
  return (set ? builtIn(set) : plainRecords()).find((record) => record.id === id)
}

/** What a picture of the set needs, without building hundreds of cases for it. */
export function setPicture(set: CaseSet): { setup: string; set: string } | undefined {
  const { example } = SET_INFO[set]
  if (example) return findCase(example)
  if (!isCubedexExtraSet(set)) return undefined
  const [first] = cubedexAllCasesForCategory(set)
  return { set, setup: new Alg(expandNotation(first.algorithm).replace(/[()]/g, '')).invert().toString() }
}

/** Cases of one group share this much of their picture. */
export const GROUP_STYLE: Partial<Record<CaseSet, ArtStyle>> = { ZBLL: 'corners', OLLCP: 'orientation', ZBLS: 'pair' }

const GROUP_TITLE: Record<string, string> = { 'No Edges': 'No edges up', 'Two Edges': 'Two edges up', 'All Edges': 'All edges up' }

export function groupTitle(subset: string) {
  const oriented = subset.match(/^(\d) Oriented$/)
  if (oriented) return `${oriented[1]} ${oriented[1] === '1' ? 'corner' : 'corners'} already up`
  const title = GROUP_TITLE[subset] ?? subsetTitle(subset)
  return title && title === subset ? title[0] + title.slice(1).replace(/ [A-Z][a-z]/g, (word) => word.toLowerCase()) : title
}

/** A set and one of its groups in one breath. Shape names such as Sune keep their capital. */
export function placeTitle(set: CaseSet, subset: string) {
  const title = groupTitle(subset)
  if (!title) return SET_INFO[set].title
  return `${SET_INFO[set].title}, ${title.includes(' ') && set !== 'OLLCP' ? title[0].toLowerCase() + title.slice(1) : title}`
}

export type CaseGroup = { id: string; subset: string; title: string; pictured: AlgorithmRecord; records: AlgorithmRecord[] }

export function groupsIn(set: CaseSet, stored: AlgorithmRecord[] = []): CaseGroup[] {
  const records = casesIn(set, stored)
  const bySubset = new Map<string, AlgorithmRecord[]>()
  for (const record of records) {
    const subset = caseSubset(record)
    const list = bySubset.get(subset)
    if (list) list.push(record)
    else bySubset.set(subset, [record])
  }
  const order = new Set([...(set === '2-Look OLL' ? ['Edge Orientation'] : []), ...subsetsForSet(set, records), ...bySubset.keys()])
  return [...order].flatMap((subset) => {
    const list = bySubset.get(subset)
    return list ? [{ id: slug(subset), subset, title: groupTitle(subset), pictured: list[0], records: list }] : []
  }).sort((left, right) => (set === 'OLLCP' ? Number(left.subset.slice(4)) - Number(right.subset.slice(4)) : 0))
}

/** A set this long is opened one group at a time. */
const LONG = 60
export const opensByGroup = (set: CaseSet) => setSize(set) > LONG

const PLACE = 'set-'
const GROUP = '~'

export const placeItem = (set: CaseSet, group?: string) => `${PLACE}${slug(set)}${group ? GROUP + group : ''}`

export function readPlace(item: string | undefined): { set: CaseSet; group?: string } | undefined {
  if (!item?.startsWith(PLACE)) return undefined
  const [name, group] = item.slice(PLACE.length).split(GROUP)
  const set = CASE_SETS.find((entry) => slug(entry) === name)
  return set && { set, group: group || undefined }
}

export const setTitle = (record: AlgorithmRecord) => { const set = homeSet(record); return set ? SET_INFO[set].title : record.set }

/** What to call a case where one line of text is needed, never its catalogue number. */
export function caseHeading(record: AlgorithmRecord) {
  const title = caseTitle(record.name)
  if (title && hasOwnName(record.name)) return title
  const name = setTitle(record)
  return title ? `${name}, ${record.set === 'F2L' ? title[0].toLowerCase() + title.slice(1) : title}` : `${name} case`
}

const NEAR = 12

/** Up to a dozen neighbours, the case itself left out. */
export function near(records: AlgorithmRecord[], id: string) {
  const others = records.filter((entry) => entry.id !== id)
  const at = records.findIndex((entry) => entry.id === id)
  const from = Math.max(0, Math.min(at - NEAR / 2, others.length - NEAR))
  return others.slice(from, from + NEAR)
}
