import { useMemo, useRef, type PointerEvent } from 'react'

const FAR_ENOUGH = 60
/** Slower than this is a finger resting there, which on the time means starting it by hand. */
const QUICK_MS = 300

/** Left for the next case, right for this one again. What starts as a swipe is no tap. */
export function useSwipe(go: (to: 'next' | 'again') => void) {
  const run = useRef(go)
  run.current = go
  const from = useRef<{ x: number; y: number; at: number }>(undefined)
  const wasSwipe = useRef(false)
  return useMemo(() => ({
    onPointerDown: (event: PointerEvent) => {
      from.current = { x: event.clientX, y: event.clientY, at: event.timeStamp }
      wasSwipe.current = false
    },
    onPointerUp: (event: PointerEvent) => {
      const start = from.current
      from.current = undefined
      if (!start || event.timeStamp - start.at > QUICK_MS) return
      const across = event.clientX - start.x
      if (Math.abs(across) < FAR_ENOUGH || Math.abs(across) < 2 * Math.abs(event.clientY - start.y)) return
      wasSwipe.current = true
      run.current(across < 0 ? 'next' : 'again')
    },
    onPointerCancel: () => { from.current = undefined },
    onClickCapture: (event: { stopPropagation(): void; preventDefault(): void }) => {
      if (!wasSwipe.current) return
      wasSwipe.current = false
      event.stopPropagation()
      event.preventDefault()
    }
  }), [])
}
