import type { AlgorithmRecord } from '../../domain/models'
import { caseTitle } from '../../domain/caseTitle'
import type { Guide, GuideBlock, Word } from '../../knowledge/types'
import type { SheetInfo } from '../../sheets/sheets'
import { searchCases } from '../train/cases/catalogue'
import { setTitle } from './cases/library'

export const SHORTEST = 2

/** Phones type curly primes, and algorithms are copied with brackets. */
export const tidy = (query: string) => query.normalize('NFKC').replace(/[\u2018\u2019\u2032`\u00b4]/g, "'").replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()

const TURN = "[UDLRFBMESudlrfbxyz]w?(?:2'?|'2?)?"
const oneTurn = new RegExp(`^${TURN}$`)
const runTogether = new RegExp(`^(?:${TURN}){3,}$`)

function asTurns(text: string): string | undefined {
  const parts = text.split(' ')
  return parts.length > 1 && parts.every((part) => oneTurn.test(part)) ? parts.join(' ') : undefined
}

const splitTurns = (text: string) => runTogether.test(text) ? text.match(new RegExp(TURN, 'g'))!.join(' ') : undefined

const plainAlg = (alg: string) => alg.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()

function byTurns(records: AlgorithmRecord[], turns: string) {
  const plain = new Map(records.map((record) => [record.id, ` ${plainAlg(record.algorithm)}`]))
  const found = searchCases(records.map((record) => ({ ...record, name: '', algorithm: plain.get(record.id)!.trim() })), turns).map((record) => record.id)
  const wanted = new Set(found)
  const loose = records.filter((record) => wanted.has(record.id))
  const exact = loose.filter((record) => plain.get(record.id)!.includes(` ${turns}`))
  const opens = (record: AlgorithmRecord) => (plain.get(record.id)!.startsWith(` ${turns}`) ? 0 : 1)
  return (exact.length ? exact : loose).sort((left, right) => opens(left) - opens(right))
}

function byName(records: AlgorithmRecord[], text: string) {
  const needle = text.toLowerCase()
  const words = needle.split(' ')
  const whole = new Set(searchCases(records, text).map((record) => record.id))
  const nameOf = (record: AlgorithmRecord) => `${record.set} ${setTitle(record)} ${record.name} ${caseTitle(record.name)}`.toLowerCase()
  const rank = (record: AlgorithmRecord) => {
    const title = caseTitle(record.name).toLowerCase()
    return title === needle ? 0 : title.startsWith(needle) ? 1 : 2
  }
  return records
    .filter((record) => whole.has(record.id) || words.every((word) => nameOf(record).includes(word)))
    .sort((left, right) => rank(left) - rank(right))
}

export function findCases(records: AlgorithmRecord[], query: string): AlgorithmRecord[] {
  const text = tidy(query)
  if (text.length < SHORTEST) return []
  const turns = asTurns(text)
  if (turns) return byTurns(records, turns)
  const named = byName(records, text)
  const together = named.length ? undefined : splitTurns(text)
  return together ? byTurns(records, together) : named
}

function wordsOf(block: GuideBlock): string {
  if (block.kind === 'steps') return [block.heading, ...block.steps].join(' ')
  if (block.kind === 'cases') return [block.heading, ...block.cases.map((entry) => entry.note)].join(' ')
  if (block.kind === 'play') return [block.heading, block.note].join(' ')
  if (block.kind === 'compare') return [block.heading, block.before.title, block.before.note, block.after.title, block.after.note].join(' ')
  return [block.kind === 'text' ? block.heading : '', block.text].join(' ')
}

/** Entries that hold every word looked for. The earlier the field it is found in, the higher it stands. */
function ranked<T>(entries: T[], query: string, fields: (entry: T) => string[]): T[] {
  const words = tidy(query).toLowerCase().split(' ')
  if (words.join(' ').length < SHORTEST) return []
  return entries
    .map((entry) => {
      const texts = fields(entry).map((text) => text.toLowerCase())
      const upTo = texts.findIndex((_, index) => { const read = texts.slice(0, index + 1).join(' '); return words.every((word) => read.includes(word)) })
      return { entry, upTo }
    })
    .filter(({ upTo }) => upTo >= 0)
    .sort((left, right) => left.upTo - right.upTo)
    .map(({ entry }) => entry)
}

export const findGuides = (guides: Guide[], query: string) => ranked(guides, query, (guide) => [guide.title, guide.line, guide.blocks.map(wordsOf).join(' ')])
export const findWords = (words: Word[], query: string) => ranked(words, query, (word) => [[word.word, ...(word.also ?? [])].join(' '), word.meaning])
export const findSheets = (sheets: SheetInfo[], query: string) => ranked(sheets, query, (sheet) => [sheet.title, `${sheet.group} ${sheet.line}`])
