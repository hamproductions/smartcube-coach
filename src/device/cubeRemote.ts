import { useEffect, useRef, useState } from 'react'
import type { Side } from '../domain/cubeHold'
import { subscribeResolvedMoves, useOptionalCubeConnection } from './CubeConnection'

const SETTLE_MS = 450
const SKIP_TURNS = 4
/** Inside a real solve the top layer does get spun while looking, so dropping one takes two full turns. */
export const DROP_SOLVE_TURNS = 8

/**
 * The cube as a remote control. The first turn has to come after a short stillness, so the end of
 * one attempt is never read as the start of the next.
 */
export function useCubeTurns(active: boolean, onTurn: (side: Side, move: string) => void, settleMs = SETTLE_MS) {
  const run = useRef(onTurn)
  run.current = onTurn
  useEffect(() => {
    if (!active) return
    let last = performance.now()
    let open = settleMs === 0
    return subscribeResolvedMoves((resolved) => {
      const now = performance.now()
      open ||= now - last >= settleMs
      last = now
      if (open) for (const { move } of resolved.rawMoves) run.current(move[0] as Side, move)
    })
  }, [active, settleMs])
}

export function useAnyTurn(active: boolean, run: () => void) {
  const used = useRef(false)
  useEffect(() => { used.current = false }, [active])
  useCubeTurns(active, () => {
    if (used.current) return
    used.current = true
    run()
  })
}

/** One side turned all the way round means skip, everywhere in the app. `scope` names the step, so turns of the step before never count. */
export function useFullTurn(active: boolean, run: () => void, scope: string | number = '', needed = SKIP_TURNS, only?: Side) {
  const recent = useRef<string[]>([])
  useEffect(() => { recent.current = [] }, [active, scope])
  useCubeTurns(active, (side, move) => {
    if (only && side !== only) {
      recent.current = []
      return
    }
    recent.current = [...recent.current, move].slice(-needed)
    if (recent.current.length < needed || recent.current.some((entry) => entry !== move)) return
    recent.current = []
    run()
  }, 0)
}

/** True from a turn until the cube has been still for a while. */
export function useTurning(active: boolean, stillMs = 10_000) {
  const [isTurning, setIsTurning] = useState(false)
  useEffect(() => {
    if (!active) return setIsTurning(false)
    let timer: number | undefined
    const stop = subscribeResolvedMoves(() => {
      setIsTurning(true)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setIsTurning(false), stillMs)
    })
    return () => { stop(); window.clearTimeout(timer) }
  }, [active, stillMs])
  return isTurning
}

export const useCubeOn = () => Boolean(useOptionalCubeConnection()?.handle)
