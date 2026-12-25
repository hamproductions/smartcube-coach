import { ollCases } from '../domain/algorithmCatalogue'
import { caseTitle } from '../domain/caseTitle'

const ollNames = new Map(ollCases.map((entry) => [entry.id, caseTitle(entry.name)]))
const SLOTS = { fr: 'front right', fl: 'front left', br: 'back right', bl: 'back left' } as const

export function caseLabel(caseId: string, name = '') {
  const pll = caseId.match(/^pll-(\w+)$/)
  if (pll) return pll[1] === 'skip' ? 'PLL skip' : `${pll[1][0].toUpperCase()}${pll[1].slice(1)} perm`
  const oll = ollNames.get(caseId)
  if (oll) return oll
  if (caseId.startsWith('f2l-stuck-edge-')) return 'edge stuck in the back'
  const f2l = caseId.match(/^f2l-(fr|fl|br|bl)-\d+$/)
  if (f2l) return `${SLOTS[f2l[1] as keyof typeof SLOTS]} pair`
  return caseTitle(name) || 'this case'
}

export const sentence = (text: string) => `${text[0]?.toUpperCase() ?? ''}${text.slice(1)}`

export function listed(names: string[]) {
  const unique = [...new Set(names)]
  return unique.length < 2 ? unique.join('') : `${unique.slice(0, -1).join(', ')} and ${unique.at(-1)}`
}
