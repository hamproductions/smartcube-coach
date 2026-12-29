import { useEffect, useMemo } from 'react'
import { deepenImportedSolve } from '../../coaching/history/importHistory'
import type { SolveRecord, StageRecord } from '../../domain/models'
import { recentStages } from '../../domain/recentStages'
import { kindOf, ofKind } from '../../domain/solveKind'
import { setPenalty } from '../../storage/database'
import { SolveAnalysis } from './SolveAnalysis'

/** One solve beside the solver's others of the same kind. */
export function SolveInFull({ solve, solves, stages, onDeleted, onChanged }: { solve: SolveRecord; solves: SolveRecord[]; stages: StageRecord[]; onDeleted(): void; onChanged(): void }) {
  const history = useMemo(() => {
    const same = ofKind(solves, stages, kindOf(solve))
    return recentStages(same.solves, same.stages, solve.endedAt)
  }, [solve, solves, stages])
  useEffect(() => {
    let cancelled = false
    void deepenImportedSolve(solve).then((fresh) => { if (fresh && !cancelled) onChanged() }).catch(() => undefined)
    return () => { cancelled = true }
  }, [solve, onChanged])
  return (
    <SolveAnalysis
      solve={solve}
      stages={stages.filter((stage) => stage.solveId === solve.id).sort((left, right) => left.startEvent - right.startEvent)}
      history={history}
      onDeleted={onDeleted}
      penalty={solve.penalty === '+2' ? 'plus_two' : solve.penalty === 'dnf' ? 'dnf' : 'none'}
      onPenalty={(next) => { void setPenalty(solve.id, next === 'plus_two' ? '+2' : next === 'dnf' ? 'dnf' : 'none').then(onChanged) }}
    />
  )
}
