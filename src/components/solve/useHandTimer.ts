import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { newSharedScramble } from '../../device/CubeConnection'
import { kindForSolve } from '../../device/currentKind'
import { createId } from '../../domain/ids'
import {
  ARM_HOLD_MS,
  handleArmTimeout,
  handleEscape,
  handleHoldCancel,
  handleSpaceDown,
  handleSpaceUp,
  handleStopKey,
  idleKeyboardTimerState,
  isWithinStopGuard,
  type KeyboardTimerState
} from '../../domain/keyboardTimer'
import { ANALYSIS_VERSION, type SolveRecord } from '../../domain/models'
import { setCriticalActivity } from '../../pwa/register'
import type { Inspection } from '../../storage/inspection'
import { saveSolve } from '../../storage/saveSolve'
import { isOnCancel } from './CancelKey'

/** The timer for a cube that sends nothing: the space bar, or a finger on the time. */
export function useHandTimer({ connected, pendingScramble, isReading, inspection, onSaved }: {
  connected: boolean
  pendingScramble: string
  /** While a breakdown lies over the page, the space bar belongs to it. */
  isReading: RefObject<boolean>
  inspection: Inspection
  onSaved: () => void
}) {
  const [timer, setTimer] = useState<KeyboardTimerState>(idleKeyboardTimerState)
  const { isOn: useInspection, hasPenalties } = inspection
  const timerPhase = useRef(timer.phase)
  timerPhase.current = timer.phase

  // With the page and not after it: a key pressed as soon as the page is there counts.
  useLayoutEffect(() => {
    const isSpace = (event: KeyboardEvent) => event.code === 'Space' || event.key === ' ' || event.key === 'Spacebar'
    const onKeyDown = (event: KeyboardEvent) => {
      // `event.target` is not always an Element (window/document dispatch), and calling
      // getAttribute on those throws inside the listener, which silently swallows the
      // keypress and leaves the timer at 0.00.
      const target = event.target instanceof HTMLElement ? event.target : null
      // Space activates a focused button/link; hijacking it made "Done scrambling" and
      // "Connect Smart Cube" unreachable for keyboard users.
      if (target && (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(target.tagName) || target.isContentEditable || target.getAttribute('role') === 'button')) return
      if (event.key === 'Escape') return
      const now = performance.now()
      // A running timer stops on ANY key but Escape, as every speedcubing timer does — you slam the
      // keyboard, you don't hunt for the space bar. Only the start is space-specific.
      if (timerPhase.current === 'running') {
        event.preventDefault()
        setTimer((state) => state.phase === 'running' ? handleStopKey(state, now) : state)
        return
      }
      if (!isSpace(event) || isReading.current) return
      event.preventDefault()
      setTimer((state) => isWithinStopGuard(state, now) ? state : handleSpaceDown(state, now))
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (!isSpace(event)) return
      setTimer((state) => handleSpaceUp(state, performance.now(), useInspection))
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [useInspection])

  const isTiming = timer.phase !== 'idle' && timer.phase !== 'stopped'
  useEffect(() => {
    if (!isTiming) return
    setCriticalActivity(true)
    return () => setCriticalActivity(false)
  }, [isTiming])

  const timerElement = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const onTouchStart = (event: TouchEvent) => {
      if (isOnCancel(event.target)) return
      const now = performance.now()
      if (timerPhase.current === 'running') {
        event.preventDefault()
        setTimer((state) => handleStopKey(state, now))
        return
      }
      if (connected || !(event.target instanceof Node) || !timerElement.current?.contains(event.target)) return
      event.preventDefault()
      setTimer((state) => isWithinStopGuard(state, now) ? state : handleSpaceDown(state, now))
    }
    const onTouchEnd = () => {
      const now = performance.now()
      setTimer((state) => handleSpaceUp(state, now, useInspection))
    }
    const onTouchCancel = () => setTimer(handleHoldCancel)
    window.addEventListener('touchstart', onTouchStart, { passive: false })
    window.addEventListener('touchend', onTouchEnd)
    window.addEventListener('touchcancel', onTouchCancel)
    return () => {
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchCancel)
    }
  }, [useInspection, connected])

  // holding -> armed after the hold threshold. Without this the release always fell back
  // to idle and the timer could never start.
  useEffect(() => {
    if ((timer.phase !== 'holding' && timer.phase !== 'inspectionHolding') || timer.holdStartedAt === undefined) return
    // The end of this hold, not the clock: a timeout can come a moment early, and there is no second one.
    const heldUntil = timer.holdStartedAt + ARM_HOLD_MS
    const id = setTimeout(() => setTimer((state) => handleArmTimeout(state, heldUntil)), ARM_HOLD_MS)
    return () => clearTimeout(id)
  }, [timer.phase, timer.holdStartedAt])

  // A timer that discards its result is a stopwatch, not a trainer. On stop the solve is
  // written with source 'keyboard' and stateVerified false: no smart-cube move stream
  // backs it, so it must not masquerade as a captured solve.
  useEffect(() => {
    if (timer.phase !== 'stopped' || timer.startedAt === undefined || timer.stoppedAt === undefined) return
    const durationMs = timer.stoppedAt - timer.startedAt
    if (durationMs < 1000) return
    const endedAt = Date.now()
    const record: SolveRecord = {
      id: createId(),
      sessionId: kindForSolve(),
      puzzle: '3x3x3',
      scramble: pendingScramble,
      scrambleGenerator: 'cubing.js-333',
      startedAt: endedAt - durationMs,
      endedAt,
      penalty: hasPenalties ? timer.penalty ?? 'none' : 'none',
      analysisVersion: ANALYSIS_VERSION,
      rawEventIds: [],
      moves: [],
      source: 'keyboard',
      stateVerified: false,
      verificationDetail: 'keyboard timer, no move stream'
    }
    void saveSolve(record)
      .then(onSaved, () => undefined)
      .then(() => newSharedScramble())
      .catch(() => undefined)
  }, [timer.phase, timer.startedAt, timer.stoppedAt])

  const cancel = useCallback(() => setTimer(handleEscape), [])
  return { timer, timerElement, cancel }
}
