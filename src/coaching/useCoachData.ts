import { useCallback, useEffect, useState } from 'react'
import { subscribeSolveRecorded } from '../device/recordCapture'
import { ofKind } from '../domain/solveKind'
import { repositories } from '../storage/database'
import { importLocalHistory } from './history/importHistory'
import type { CoachData } from './compose'

/** Only normal solves: slow and one-handed ones say nothing about where time goes. */
export async function loadCoachData(): Promise<CoachData> {
  const [solves, stages, attempts] = await Promise.all([repositories.solves.all(), repositories.stages.all(), repositories.attempts.all()])
  return { ...ofKind(solves, stages), attempts }
}

export function useCoachData() {
  const [data, setData] = useState<CoachData>()
  const [error, setError] = useState('')
  const refresh = useCallback(() => loadCoachData().then(setData, (reason: unknown) => {
    setError(reason instanceof Error ? reason.message : 'Your saved solves could not be opened')
  }), [])
  useEffect(() => {
    void refresh()
    void importLocalHistory().then((receipt) => (receipt ? refresh() : undefined)).catch(() => undefined)
  }, [refresh])
  useEffect(() => subscribeSolveRecorded(() => { void refresh() }), [refresh])
  return { data, error, refresh }
}
