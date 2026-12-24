import { useEffect } from 'react'
import type { CubeEvent, CubeInputHandle } from '../../device/inputSource'
import { subscribeSolveRecorded } from '../../device/recordCapture'
import { sharedCoachSession } from './coachSessionSink'

export function useCoachSessionWiring(
  subscribe: (listener: (event: CubeEvent) => void) => () => void,
  handle: CubeInputHandle | undefined
) {
  useEffect(() => {
    const sink = sharedCoachSession()
    if (!sink) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault() }
    let guarded = false
    const guard = () => {
      const needed = sink.status.unsaved > 0
      if (needed === guarded) return
      guarded = needed
      if (needed) window.addEventListener('beforeunload', warn)
      else window.removeEventListener('beforeunload', warn)
    }
    const stops = [
      subscribe((event) => sink.recordEvent(event)),
      subscribeSolveRecorded((recorded) => sink.recordSolve(recorded)),
      sink.subscribe(guard)
    ]
    guard()
    return () => {
      for (const stop of stops) stop()
      window.removeEventListener('beforeunload', warn)
    }
  }, [subscribe])

  useEffect(() => {
    if (handle) sharedCoachSession()?.identify({ name: handle.name, mac: handle.mac, protocol: handle.protocol }, handle.capabilities as Record<string, boolean>)
  }, [handle])
}
