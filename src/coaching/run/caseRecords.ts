import type { KPuzzle } from 'cubing/kpuzzle'
import { Alg } from 'cubing/alg'
import { tokens } from '../../components/train/cases/caseState'
import { f2lCatalogue } from '../../domain/f2lCatalogue'
import type { AlgorithmRecord, SolveRecord, StageRecord } from '../../domain/models'
import { defaultAlgorithms } from '../../domain/training'
import { ownAlgorithm } from '../ownAlgorithm'

const builtIn = new Map(defaultAlgorithms.map((record) => [record.id, record]))

function f2lRecord(id: string): AlgorithmRecord | undefined {
  const match = id.match(/^f2l-(fr|fl|br|bl)-(\d+)$/)
  const entry = match && f2lCatalogue.find((item) => item.slot.toLowerCase() === match[1] && String(item.caseNumber) === match[2])
  if (!entry) return undefined
  return {
    id, set: 'F2L', name: entry.name, algorithm: entry.algorithm, setup: new Alg(entry.algorithm).invert().toString(),
    targetMs: 2000, mastery: 0, dueAt: 0, orientations: [entry.slot]
  }
}

/** Stored records carry the solver's own algorithm choice, so they win. The full F2L set takes seconds to build and is not needed for a few cases. */
export function caseRecords(ids: string[], stored: AlgorithmRecord[]) {
  const known = new Map(stored.map((record) => [record.id, record]))
  const records = new Map<string, AlgorithmRecord>()
  for (const id of new Set(ids)) {
    const record = known.get(id) ?? builtIn.get(id) ?? f2lRecord(id)
    if (record) records.set(id, record)
  }
  return records
}

export type Solution = { moves: string; own: boolean }

export function solutionFor(puzzle: KPuzzle, record: AlgorithmRecord, solves: SolveRecord[], stages: StageRecord[]): Solution {
  const own = record.set === 'F2L' ? undefined : ownAlgorithm(puzzle, record, solves, stages)
  return own ? { moves: own.algorithm, own: true } : { moves: tokens(record.algorithm).join(' '), own: false }
}
