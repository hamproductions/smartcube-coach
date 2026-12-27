import { useCallback, useEffect, useRef, useState } from 'react'
import { Alg } from 'cubing/alg'
import type { KPattern } from 'cubing/kpuzzle'
import { puzzles } from 'cubing/puzzles'
import { subscribeResolvedMoves } from './CubeConnection'
import type { ResolvedCubeMove } from './cubedex/moveTracker'

/** Turns that follow the last one this fast still belong to what was just finished. */
export const TRAILING_MS = 400

export type ScreenCubeMove = Pick<ResolvedCubeMove, 'move' | 'rawMoves' | 'pattern'>

/**
 * A cube that is only on the screen. It is put into a position at once, and the turns of the real
 * cube move it. The real cube's own position is never asked for.
 */
export function useScreenCube(onMove: (moved: ScreenCubeMove) => void) {
  const [alg, setAlg] = useState('')
  const cube = useRef<{ pattern?: KPattern; request: number; lastTurnAt: number; isTrailing: boolean }>({ request: 0, lastTurnAt: 0, isTrailing: false })
  const listener = useRef(onMove)
  listener.current = onMove

  const put = useCallback(async (setup: string) => {
    const request = ++cube.current.request
    const solved = (await puzzles['3x3x3'].kpuzzle()).defaultPattern()
    if (request !== cube.current.request) return undefined
    cube.current.pattern = solved.applyAlg(new Alg(setup))
    cube.current.isTrailing = true
    setAlg(setup)
    return cube.current.pattern
  }, [])

  useEffect(() => subscribeResolvedMoves((resolved) => {
    const at = performance.now()
    const { current } = cube
    const still = at - current.lastTurnAt
    current.lastTurnAt = at
    if (!current.pattern || (current.isTrailing && still < TRAILING_MS)) return
    current.isTrailing = false
    const moves = resolved.rawMoves.map((raw) => raw.move)
    current.pattern = current.pattern.applyAlg(new Alg(moves.join(' ')))
    setAlg((known) => [known, ...moves].filter(Boolean).join(' '))
    listener.current({ move: resolved.move, rawMoves: resolved.rawMoves, pattern: current.pattern })
  }), [])

  return { alg, put, pattern: () => cube.current.pattern }
}
