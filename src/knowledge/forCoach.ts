import type { Block } from '../coaching/compose'
import { sheetById, type SheetInfo } from '../sheets/sheets'
import { GUIDES } from './guides'
import type { Guide } from './types'

export type Reading = { guide?: Guide; sheet?: SheetInfo }

const FOR_RUNG: Record<string, { guide: string; sheet?: string }> = {
  'coach:cross-1': { guide: 'plan-the-cross', sheet: 'cross' },
  'coach:cross-2': { guide: 'plan-the-cross', sheet: 'cross' },
  'coach:cross-3': { guide: 'plan-the-cross', sheet: 'cross' },
  'coach:flow-1': { guide: 'first-pair-in-the-cross', sheet: 'cross' },
  'coach:flow-2': { guide: 'where-eyes-go', sheet: 'inserts' },
  'coach:flow-3': { guide: 'keep-the-next-pair', sheet: 'inserts' },
  'coach:flow-4': { guide: 'see-oll-early', sheet: 'f2l' }
}

const sheetForCases = (ids: string[]) => (ids.some((id) => id.startsWith('pll-')) ? 'pll' : ids.some((id) => id.startsWith('oll-')) ? 'oll' : 'f2l')

function idsFor(block: Block): { guide: string; sheet?: string } {
  if (block.kind === 'skill') return FOR_RUNG[block.rung.id]
  if (block.kind === 'solves') return { guide: block.focus === 'cross' ? 'plan-the-cross' : 'stop-less' }
  if (block.kind === 'look') return block.caseIds.some((id) => id.startsWith('pll-')) ? { guide: 'pll-from-two-sides', sheet: 'pll-two-sides' } : { guide: 'see-oll-early', sheet: 'oll' }
  if (block.caseIds.every((id) => id.startsWith('f2l-stuck-edge-'))) return { guide: 'stuck-edge', sheet: 'f2l' }
  return { guide: 'practise-one-case', sheet: sheetForCases(block.caseIds) }
}

/** What to read and what to keep open for one part of a session. */
export function readingFor(block: Block): Reading {
  const { guide, sheet } = idsFor(block)
  return { guide: GUIDES.find((entry) => entry.id === guide), sheet: sheetById(sheet) }
}
