import { useCallback, useEffect, useRef, useState } from 'react'
import { Alg } from 'cubing/alg'
import type { KPattern, KPuzzle } from 'cubing/kpuzzle'
import { mergeTurns } from '../../../coaching/ownAlgorithm'
import { subscribeResolvedMoves, trackedPattern } from '../../../device/CubeConnection'
import { followScrambleWithPrefixes } from '../../../domain/scramble'
import { solverMove, toHoldFrame } from '../cases/caseState'

export type TurnAlong = { done: number; back: string[] }

const inverse = (move: string) => (move.endsWith('2') ? move : move.endsWith("'") ? move[0] : `${move}'`)

/** Follows a list of turns made from wherever the cube is now, in the solver's own hold. */
export function useTurnAlong(puzzle: KPuzzle | undefined, rotation: string, onDone: () => void) {
  const [state, setState] = useState<TurnAlong>()
  const plan = useRef<{ moves: string[]; prefixes: KPattern[]; done: number; strays: string[] } | undefined>(undefined)
  const finished = useRef(onDone)
  finished.current = onDone

  const begin = useCallback((moves: string[]) => {
    if (!puzzle) return undefined
    const physical = trackedPattern()
    const prefixes = [physical ? toHoldFrame(puzzle, physical, rotation) : puzzle.defaultPattern()]
    for (const move of moves) prefixes.push(prefixes.at(-1)!.applyAlg(new Alg(move)))
    plan.current = { moves, prefixes, done: 0, strays: [] }
    setState({ done: 0, back: [] })
    return prefixes[0]
  }, [puzzle, rotation])

  const stop = useCallback(() => { plan.current = undefined; setState(undefined) }, [])

  useEffect(() => subscribeResolvedMoves((resolved) => {
    const current = plan.current
    if (!current || !puzzle) return
    const followed = followScrambleWithPrefixes(toHoldFrame(puzzle, resolved.pattern, rotation), current.prefixes, current.moves)
    if (followed.onTrack) {
      current.strays = []
      current.done = followed.matched ?? current.done
    } else current.strays = mergeTurns([...current.strays, ...resolved.rawMoves.map((raw) => solverMove(raw.move, rotation))])
    setState({ done: current.done, back: [...current.strays].reverse().map(inverse) })
    if (current.done < current.moves.length || !followed.onTrack) return
    plan.current = undefined
    finished.current()
  }), [puzzle, rotation])

  return { state, begin, stop }
}
