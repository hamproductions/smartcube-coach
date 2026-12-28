import type { SolveKind } from './solveKind'

/** What can be asked of a list of results. acubemy's history has the same shape: a few choices that all start at "All". */
export type ResultFilter = {
  kind: 'all' | SolveKind
  when: 'any' | 'today' | 'week' | 'month' | 'dates'
  /** Days as yyyy-mm-dd, both included. */
  from: string
  to: string
  than: 'any' | 'under' | 'over'
  seconds: number
  outcome: 'all' | 'solved' | 'missed'
  caseId: string
  /** `cases` puts the results of each case together. */
  order: 'newest' | 'fastest' | 'slowest' | 'cases'
}

export type Filtered = { at?: number; ms: number; isMissed: boolean; kind?: SolveKind; caseId?: string }

export const NO_FILTER: ResultFilter = { kind: 'all', when: 'any', from: '', to: '', than: 'any', seconds: 15, outcome: 'all', caseId: '', order: 'newest' }

const startOfDay = (at: number) => new Date(at).setHours(0, 0, 0, 0)
const dayStart = (day: string) => new Date(`${day}T00:00:00`).getTime()

function span({ when, from, to }: ResultFilter, now: number): [number, number] {
  const today = startOfDay(now)
  if (when === 'today') return [today, Infinity]
  if (when === 'week') return [new Date(today).setDate(new Date(today).getDate() - ((new Date(today).getDay() + 6) % 7)), Infinity]
  if (when === 'month') return [new Date(today).setDate(1), Infinity]
  if (when !== 'dates') return [-Infinity, Infinity]
  return [from ? dayStart(from) : -Infinity, to ? new Date(dayStart(to)).setDate(new Date(dayStart(to)).getDate() + 1) : Infinity]
}

/** The entries that pass, in the order they came. */
export function narrow<T>(entries: T[], read: (entry: T) => Filtered, filter: ResultFilter, now: number): T[] {
  const [first, end] = span(filter, now)
  return entries.filter((entry) => {
    const { at, ms, isMissed, kind, caseId } = read(entry)
    if (filter.kind !== 'all' && kind !== filter.kind) return false
    if (filter.when !== 'any' && (at === undefined || at < first || at >= end)) return false
    if (filter.outcome !== 'all' && isMissed !== (filter.outcome === 'missed')) return false
    if (filter.caseId && caseId !== filter.caseId) return false
    if (filter.than === 'any') return true
    return !isMissed && (filter.than === 'under' ? ms < filter.seconds * 1000 : ms > filter.seconds * 1000)
  })
}

/** Missed ones have no time, so they come last whichever end is asked for. */
export function inOrder<T>(newestFirst: T[], read: (entry: T) => Filtered, order: ResultFilter['order']): T[] {
  if (order === 'newest' || order === 'cases') return newestFirst
  const sign = order === 'fastest' ? 1 : -1
  return [...newestFirst].sort((left, right) => Number(read(left).isMissed) - Number(read(right).isMissed) || sign * (read(left).ms - read(right).ms))
}

const KIND_WORDS: Record<SolveKind, string> = { default: 'normal', slow: 'slow', 'one-handed': 'one-handed' }
const WHEN_WORDS = { any: '', today: 'today', week: 'this week', month: 'this month' }
const dayWords = (day: string) => new Date(dayStart(day)).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

function datesInWords({ from, to }: ResultFilter) {
  if (from && from === to) return `on ${dayWords(from)}`
  if (from && to) return `${dayWords(from)} to ${dayWords(to)}`
  if (from) return `since ${dayWords(from)}`
  return to ? `up to ${dayWords(to)}` : ''
}

/** "12 solves, one-handed, this week" */
export function inWords(count: number, noun: [one: string, many: string], filter: ResultFilter, caseName = '') {
  return [
    `${count} ${noun[count === 1 ? 0 : 1]}`,
    filter.kind === 'all' ? '' : KIND_WORDS[filter.kind],
    caseName,
    filter.outcome === 'all' ? '' : filter.outcome,
    filter.than === 'any' ? '' : `${filter.than} ${filter.seconds}`,
    filter.when === 'dates' ? datesInWords(filter) : WHEN_WORDS[filter.when]
  ].filter(Boolean).join(', ')
}

export const isSame = (left: ResultFilter, right: ResultFilter) => (Object.keys(left) as Array<keyof ResultFilter>).every((key) => left[key] === right[key] || (key === 'seconds' && left.than === 'any'))
