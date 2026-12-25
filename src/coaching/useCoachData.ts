import { useCallback, useEffect, useState } from 'react'
import { subscribeSolveRecorded } from '../device/recordCapture'
import { repositories } from '../storage/database'
import { importLocalHistory } from './history/importHistory'
import type { CoachData } from './compose'

export async function loadCoachData(): Promise<CoachData> {
  const [solves, stages, attempts] = await Promise.all([repositories.solves.all(), repositories.stages.all(), repositories.attempts.all()])
  return { solves, stages, attempts }
}

export function useCoachData() {
  const [data, setData] = useState<CoachData>()
  const [error, setError] = useState('')
  const refresh = useCallback(() => loadCoachData().then(setData, (reason: unknown) => {
    setError(reason instanceof Error ? reason.message : 'Local storage could not be opened')
  }), [])
  useEffect(() => {
    void refresh()
    void importLocalHistory().then((receipt) => (receipt ? refresh() : undefined)).catch(() => undefined)
  }, [refresh])
  useEffect(() => subscribeSolveRecorded(() => { void refresh() }), [refresh])
  return { data, error, refresh }
}
