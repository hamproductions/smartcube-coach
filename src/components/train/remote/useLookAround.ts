import { useCallback, useMemo, useRef, type PointerEvent } from 'react'
import { multiplyQuaternions, type Quaternion } from '../../../domain/gyro'
import type { Lean } from '../../solve/Cube3D'

const STRAIGHT: Quaternion = { x: 0, y: 0, z: 0, w: 1 }
const TAP_PX = 8
/** Half a turn of the cube for a drag of this many pixels. */
const HALF_TURN_PX = 260
/** A quarter turn for a key. */
const STEP_PX = HALF_TURN_PX / 2
/** To the right on the screen, for a cube seen over its front right corner. */
const RIGHT = { x: Math.cos(32 * Math.PI / 180), z: -Math.sin(32 * Math.PI / 180) }

const about = (x: number, y: number, z: number, pixels: number): Quaternion => {
  const half = pixels / HALF_TURN_PX * Math.PI / 2
  return { x: x * Math.sin(half), y: y * Math.sin(half), z: z * Math.sin(half), w: Math.cos(half) }
}

/** A cube without a gyroscope is looked at from behind and below by dragging the one on the screen. What moves is no tap. */
export function useLookAround(lean: Lean, isOn: boolean) {
  const show = useRef<Parameters<Lean>[0]>(undefined)
  const view = useRef(STRAIGHT)
  const from = useRef<{ x: number; y: number }>(undefined)
  const isDragged = useRef(false)
  const wanted = useRef(isOn)
  wanted.current = isOn

  const both = useCallback<Lean>((next) => {
    show.current = next
    const stop = lean(next)
    if (wanted.current) next(view.current, true)
    return () => { show.current = undefined; stop() }
  }, [lean])

  const straighten = useCallback(() => {
    view.current = STRAIGHT
    if (wanted.current) show.current?.(STRAIGHT, true)
  }, [])

  const tip = useCallback((across: number, down: number) => {
    if (!wanted.current) return
    view.current = multiplyQuaternions(multiplyQuaternions(about(0, 1, 0, across * STEP_PX), about(RIGHT.x, 0, RIGHT.z, down * STEP_PX)), view.current)
    show.current?.(view.current)
  }, [])

  const handlers = useMemo(() => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      from.current = { x: event.clientX, y: event.clientY }
      isDragged.current = false
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const start = from.current
      if (!start || !wanted.current) return
      const [across, down] = [event.clientX - start.x, event.clientY - start.y]
      if (!isDragged.current && Math.hypot(across, down) < TAP_PX) return
      if (!isDragged.current) event.currentTarget.setPointerCapture?.(event.pointerId)
      isDragged.current = true
      from.current = { x: event.clientX, y: event.clientY }
      view.current = multiplyQuaternions(multiplyQuaternions(about(0, 1, 0, across), about(RIGHT.x, 0, RIGHT.z, down)), view.current)
      show.current?.(view.current, true)
    },
    onPointerUp: () => { from.current = undefined },
    onPointerCancel: () => { from.current = undefined },
    onClickCapture: (event: { stopPropagation(): void; preventDefault(): void }) => {
      if (!isDragged.current) return
      isDragged.current = false
      event.stopPropagation()
      event.preventDefault()
    }
  }), [])

  return { lean: both, straighten, tip, handlers }
}
