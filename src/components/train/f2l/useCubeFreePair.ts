import { useEffect, useRef, useState } from 'react'
import { Alg } from 'cubing/alg'
import type { KPattern, KPuzzle } from 'cubing/kpuzzle'
import { puzzles } from 'cubing/puzzles'
import { subscribeResolvedMoves } from '../../../device/CubeConnection'
import { TRAILING_MS } from '../../../device/screenCube'
import type { FreePairPrompt } from '../../../domain/freePair'
import { reorientToSolvedCenters } from '../../../domain/lastLayer'
import { solverMove } from '../cases/caseState'
import { GRIPS, STRAIGHT, throughGrip } from '../remote/grips'

const HOLD = 'z2'
const LONGEST_OPTION = 14

const upright = (pattern: KPattern) => reorientToSolvedCenters(pattern) ?? pattern

/** The position is on the screen. The finish is turned on the cube in the hands, whatever that one looks like. */
export function useCubeFreePair(prompt: FreePairPrompt | undefined, enabled: boolean, answered: boolean, onPick: (index: number) => void) {
  const [turned, setTurned] = useState<string[]>([])
  const puzzle = useRef<KPuzzle | undefined>(undefined)
  const position = useRef<{ states: KPattern[]; finals: KPattern[]; turns: string[] } | undefined>(undefined)
  const lastTurnAt = useRef(0)
  const isTrailing = useRef(false)
  const latest = useRef({ answered, onPick })
  latest.current = { answered, onPick }

  useEffect(() => {
    position.current = undefined
    setTurned([])
    if (!enabled || !prompt) return
    let cancelled = false
    void (async () => {
      const loaded = puzzle.current ?? await puzzles['3x3x3'].kpuzzle()
      puzzle.current = loaded
      if (cancelled) return
      const start = upright(loaded.defaultPattern().applyAlg(new Alg(prompt.setup.replace(/[()]/g, ' '))))
      position.current = {
        states: GRIPS.map(() => start),
        finals: prompt.options.map((option) => upright(start.applyAlg(new Alg(option.replace(/[()]/g, ' '))))),
        turns: []
      }
      isTrailing.current = true
    })().catch(() => undefined)
    return () => { cancelled = true }
  }, [prompt, enabled])

  useEffect(() => {
    if (!enabled) return
    return subscribeResolvedMoves((resolved) => {
      const now = performance.now()
      const still = now - lastTurnAt.current
      lastTurnAt.current = now
      const { current } = position
      if (!current || latest.current.answered || (isTrailing.current && still < TRAILING_MS)) return
      isTrailing.current = false
      const moves = resolved.rawMoves.map((raw) => solverMove(raw.move, HOLD))
      current.turns.push(...moves)
      current.states = current.states.map((state, index) => moves.reduce((held, move) => held.applyMove(throughGrip(move, GRIPS[index])), state))
      setTurned([...current.turns])
      const straight = GRIPS.indexOf(STRAIGHT)
      const matches = (state: KPattern) => current.finals.findIndex((final) => final.isIdentical(state))
      const index = matches(current.states[straight])
      if (index >= 0) latest.current.onPick(index)
      else if (current.turns.length > 2) {
        const held = current.states.map(matches).filter((match) => match >= 0)
        if (held.length === 1) latest.current.onPick(held[0])
      }
    })
  }, [enabled])

  return { turned, offOptions: turned.length > LONGEST_OPTION }
}
