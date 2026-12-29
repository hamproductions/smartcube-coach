import { ollCases } from './algorithmCatalogue'

const ollNames = new Map(ollCases.map((entry) => [Number(entry.id.slice(4)), entry.name.replace(/^OLL \d+ /, '')]))

/** Names this app gave OLL cases before they were corrected. Browsers have stored them. A name a solver wrote is none of them. */
const CORRECTED = new Set([
  'Anti-Mounted Fish', 'Mounted Fish', 'Lightning Bolt', 'Anti-Lightning Bolt', 'Mario', 'Luigi', 'Double Sune', 'Anti-Double Sune', 'Bowtie', 'Anti-Bowtie',
  'Duck', 'Anti-Mounted Fish Salad', 'Mounted Fish Salad', 'Mario Head', 'Luigi Head', 'Mario Cap', 'Anti-Awkward Fish', 'Seein Headlights', 'Right Front Squishy', 'H'
])

/**
 * The name a cuber says for a case, or nothing when all it has is a catalogue number.
 * Cases are shown by their picture. A number never reaches the screen.
 */
export function caseTitle(name = ''): string {
  const oll = name.match(/^OLL (\d+)(?: (.+))?$/)
  if (oll) return (oll[2] && !CORRECTED.has(oll[2]) && oll[2]) || (ollNames.get(Number(oll[1])) ?? oll[2] ?? '')
  const ollcp = name.match(/^OLLCP(\d+) \d+$/)
  if (ollcp) return ollNames.get(Number(ollcp[1])) ?? ''
  const slot = name.match(/^F2L \d+ - (\w+) (\w+)$/)
  if (slot) return `${slot[1]} ${slot[2].toLowerCase()}`
  if (/^(F2L ?|WV |VHLS |ZBLL |ZBLS-)\d+$/.test(name)) return ''
  const family = name.match(/^(?:EOLL|COLL|CMLL) (.+?)(?: \d+)?$/)
  if (family) return family[1]
  if (/^Stuck edge \d+$/.test(name)) return 'Stuck edge'
  if (LAST_SIX_NAME.test(name)) return ''
  return name.replace(/^(\w+) Perm$/, '$1 perm')
}

/** A subset's name, or nothing when it is a number the picture has to stand in for. */
export function subsetTitle(subset: string): string {
  if (/^OLL \d+$/.test(subset)) return caseTitle(subset)
  if (/^(Case \d+|(AS|H|L|Pi|S|T|U)\d|\d+-mover)$/.test(subset) || LAST_SIX_NAME.test(subset)) return ''
  return SLOT_NAMES[subset] ?? subset
}

const SLOT_NAMES: Record<string, string> = { FR: 'Front right', FL: 'Front left', BL: 'Back left', BR: 'Back right' }

const SHARED_NAME = /^(F2L|WV|VHLS|OLLCP|ZBLL|ZBLS|COLL|CMLL|Stuck edge)\b|^OLLCP|^ZBLS/

/** Counts of flipped edges, top and bottom, which upstream uses as names for the last six edges. */
const LAST_SIX_NAME = /^((Front |Back )?\d \/ \d|\d (Adj|Opp) \/ \d|All 6|Arrow)( \(\w+ \w+\))?$/

/** Whether the name on its own says which case it is. */
export const hasOwnName = (name: string) => !SHARED_NAME.test(name) && !LAST_SIX_NAME.test(name)

/** A case in words for a screen reader or a list of answers, where a picture cannot go. */
export function caseInWords({ name, algorithm }: { name: string; algorithm: string }): string {
  const title = caseTitle(name)
  return hasOwnName(name) && title ? title : [title, algorithm].filter(Boolean).join(', ')
}

const PAIRS = ['First', 'Second', 'Third', 'Last']

/** "F2L 3" is the third pair of the solve, not a case. */
export const stageTitle = (name: string) => name.replace(/^F2L ([1-4])$/, (_, order: string) => `${PAIRS[Number(order) - 1]} pair`)
