import { useEffect, useMemo, useRef, useState } from 'react'
import { caseCosts, type CaseCost } from '../../../coaching/costs'
import { caseRecords } from '../../../coaching/run/caseRecords'
import { loadCoachData } from '../../../coaching/useCoachData'
import { subscribeSolveSaved } from '../../../device/recordCapture'
import type { AlgorithmRecord } from '../../../domain/models'

const SHOWN = 8
const ENOUGH = 3
const inTenths = (ms: number) => Math.round(ms / 100) / 10
const part = (name: string, ms: number) => (inTenths(ms) > 0 ? [`${name} +${inTenths(ms).toFixed(1)} s`] : [])

/**
 * The solver's dearest cases. `undefined` until the solves are read, nothing when they are too few to tell. After an update the
 * stored solves are read again one by one, so the list follows them as long as `isUntouched`: never under the solver's hands.
 */
export function useYours(stored: AlgorithmRecord[], isUntouched: () => boolean) {
  const untouched = useRef(isUntouched)
  untouched.current = isUntouched
  const [costs, setCosts] = useState<CaseCost[]>()
  useEffect(() => {
    let cancelled = false
    const read = () => loadCoachData()
      .then(({ solves, stages }) => { if (!cancelled && untouched.current()) setCosts(caseCosts(solves, stages).slice(0, SHOWN)) })
      .catch(() => { if (!cancelled) setCosts((known) => known ?? []) })
    void read()
    const stop = subscribeSolveSaved(() => { if (untouched.current()) void read() })
    return () => {
      cancelled = true
      stop()
    }
  }, [])
  return useMemo(() => {
    if (!costs) return undefined
    const known = caseRecords(costs.map((cost) => cost.caseId), stored)
    const records = costs.flatMap((cost) => known.get(cost.caseId) ?? [])
    const notes = new Map(costs.map((cost) => [cost.caseId, [...part('look', cost.lookMs), ...part('turn', cost.turnMs)].join('\n')]))
    return { records: records.length >= ENOUGH ? records : [], notes }
  }, [costs, stored])
}
