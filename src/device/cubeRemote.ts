import { useEffect, useRef } from 'react'
import type { Side } from '../domain/cubeHold'
import { subscribeResolvedMoves, useOptionalCubeConnection } from './CubeConnection'

const SETTLE_MS = 450
const SKIP_TURNS = 4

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

/** One side turned all the way round means skip, everywhere in the app. */
export function useFullTurn(active: boolean, run: () => void) {
  const recent = useRef<string[]>([])
  useEffect(() => { recent.current = [] }, [active])
  useCubeTurns(active, (_side, move) => {
    recent.current = [...recent.current, move].slice(-SKIP_TURNS)
    if (recent.current.length < SKIP_TURNS || recent.current.some((entry) => entry !== move)) return
    recent.current = []
    run()
  }, 0)
}

export const useCubeOn = () => Boolean(useOptionalCubeConnection()?.handle)
