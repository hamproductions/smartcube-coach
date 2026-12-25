import { useEffect, useMemo, useState } from 'react'
import type { KPuzzle } from 'cubing/kpuzzle'
import type { AlgorithmRecord } from '../domain/models'
import type { CoachData } from './compose'
import { findLeaks, leakReason, type Leak } from './leaks'
import { ownAlgorithm } from './ownAlgorithm'
import { useCoachData } from './useCoachData'

const WORST = 8
const known = new Map<string, string | null>()

const newest = (data: CoachData) => data.solves.reduce((latest, solve) => Math.max(latest, solve.endedAt), 0)

/**
 * What the solver's own solves say about a list of cases: the ones that cost the most and the
 * algorithm they really turn. Empty until enough solves are recorded, never a guess.
 */
export function useYours(records: AlgorithmRecord[]) {
  const { data } = useCoachData()
  const [own, setOwn] = useState<Map<string, string>>(new Map())
  const costly = useMemo(() => {
    const worst = new Map<string, Leak>()
    if (!data) return worst
    for (const set of ['OLL', 'PLL'] as const) for (const leak of findLeaks(data.solves, data.stages).filter((entry) => entry.set === set).slice(0, WORST)) worst.set(leak.caseId, leak)
    return worst
  }, [data])
  const wanted = records.filter((record) => record.set === 'OLL' || record.set === 'PLL')
  const key = wanted.map((record) => record.id).join()

  useEffect(() => {
    if (!data?.solves.length || !wanted.length) return
    let cancelled = false
    const stamp = newest(data)
    const read = async (puzzle: KPuzzle) => {
      for (const record of wanted) {
        const id = `${record.id} ${stamp}`
        if (!known.has(id)) {
          await new Promise((resolve) => window.setTimeout(resolve))
          if (cancelled) return
          known.set(id, ownAlgorithm(puzzle, record, data.solves, data.stages)?.algorithm ?? null)
        }
        const algorithm = known.get(id)
        if (algorithm) setOwn((current) => (current.get(record.id) === algorithm ? current : new Map(current).set(record.id, algorithm)))
      }
    }
    void import('cubing/puzzles').then(({ puzzles }) => puzzles['3x3x3'].kpuzzle()).then(read).catch(() => undefined)
    return () => { cancelled = true }
  }, [data, key])

  return {
    solves: data?.solves.length,
    /** Why a case costs time, in words that follow "Here", or nothing. */
    reason: (caseId: string) => { const leak = costly.get(caseId); return leak && leakReason[leak.kind]('it') },
    own: (caseId: string) => own.get(caseId)
  }
}
