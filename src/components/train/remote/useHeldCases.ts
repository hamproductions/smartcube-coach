import { useEffect, useMemo, useState } from 'react'
import type { KPuzzle } from 'cubing/kpuzzle'
import type { CoachData } from '../../../coaching/compose'
import { HELD_CASES, PLAIN_INSERTS, heldCase, type HeldCase } from '../../../coaching/heldDrill'
import { stagesBySolve } from '../../../coaching/round'
import { ownWays, roundCases } from '../../../coaching/rounds'
import { caseRecords } from '../../../coaching/run/caseRecords'
import { loadCoachData } from '../../../coaching/useCoachData'
import type { AlgorithmRecord } from '../../../domain/models'

/** The cases the solver turns the cube round for, the dearest first, each in the slot where it lay in the hands. Plain inserts fill up the rest. */
export function useHeldCases(puzzle: KPuzzle | undefined, stored: AlgorithmRecord[] | undefined) {
  const [data, setData] = useState<Pick<CoachData, 'solves' | 'stages'>>()
  useEffect(() => {
    let cancelled = false
    void loadCoachData().then((loaded) => { if (!cancelled) setData(loaded) }, () => { if (!cancelled) setData({ solves: [], stages: [] }) })
    return () => { cancelled = true }
  }, [])
  return useMemo(() => {
    if (!puzzle || !data || !stored) return undefined
    const stages = stagesBySolve(data.stages)
    const own = new Set(roundCases(data.solves, stages).map(({ caseId }) => caseId))
    const ids = [...new Set([...own, ...PLAIN_INSERTS])].slice(0, HELD_CASES)
    return [...caseRecords(ids, stored).values()].map((record): HeldCase => ({ ...heldCase(puzzle, record, ownWays(data.solves, stages, record.id)), isFromSolves: own.has(record.id) }))
  }, [puzzle, data, stored])
}
