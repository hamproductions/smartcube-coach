import { useCallback, useEffect, useRef } from 'react'
import { subscribeResolvedMoves, useOptionalCubeConnection, wasDropped } from '../../../device/CubeConnection'

/** A lost connection is noticed only after a while. A solver who seemed to stand still so shortly before may have turned on unheard. */
export const NOTICED_LATE_MS = 20_000

/**
 * Runs `startOver` when the cube is gone and again when one is there. A try with a gap in it does not count and comes again.
 * The answer is for a miss that no turn brought about: it is taken back when the connection turns out to have been lost by then.
 */
export function useGap(startOver: () => void) {
  const handle = useOptionalCubeConnection()?.handle
  const before = useRef(handle)
  const doubtful = useRef<{ at: number; takeBack: () => void }>(undefined)
  const latest = useRef(startOver)
  latest.current = startOver

  /** Whoever is heard turning was connected. */
  useEffect(() => subscribeResolvedMoves(() => { doubtful.current = undefined }), [])

  useEffect(() => {
    if (before.current === handle) return
    before.current = handle
    const { current: miss } = doubtful
    doubtful.current = undefined
    if (miss && !handle && wasDropped() && performance.now() - miss.at < NOTICED_LATE_MS) miss.takeBack()
    latest.current()
  }, [handle])

  return useCallback((takeBack: () => void) => { doubtful.current = { at: performance.now(), takeBack } }, [])
}
