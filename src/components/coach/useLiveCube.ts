import { useEffect, useState } from 'react'
import { subscribeResolvedMoves, subscribeTrackerReset, trackedPattern } from '../../device/CubeConnection'
import { patternToPlayerAlg } from '../../domain/cubedex/scramble'

const current = () => {
  const pattern = trackedPattern()
  if (!pattern) return ''
  try { return patternToPlayerAlg(pattern) } catch { return '' }
}

export function useLiveCube(connected: boolean) {
  const [alg, setAlg] = useState(current)
  useEffect(() => { setAlg(current()) }, [connected])
  useEffect(() => {
    const stops = [
      subscribeResolvedMoves((resolved) => setAlg((known) => [known, ...resolved.rawMoves.map((raw) => raw.move)].filter(Boolean).join(' '))),
      subscribeTrackerReset(() => setAlg(current()))
    ]
    return () => { for (const stop of stops) stop() }
  }, [])
  return alg
}
