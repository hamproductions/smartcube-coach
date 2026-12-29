import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { KPuzzle } from 'cubing/kpuzzle'
import type { AlgorithmRecord } from '../../../domain/models'
import { subscribeResolvedMoves } from '../../../device/CubeConnection'
import type { Pose } from '../remote/pose'
import { RemoteRun } from '../remote/remoteRun'
import { useGap } from '../remote/useGap'
import type { AttemptInput } from './attempts'
import { solverMove } from './caseState'

export type AttemptState = {
  record: AlgorithmRecord
  input: AttemptInput
  /** When the case was shown. */
  startedAt: number
  /** The first turn. */
  recognizedAt?: number
  endedAt?: number
  success?: boolean
  /** What the cube on the screen has done since. */
  moves: string[]
}

type Options = {
  puzzle: KPuzzle | undefined
  rotation: string
  cube: boolean
  pose: RefObject<Pose>
  onShown: () => void
  onDone: (state: AttemptState) => void
}

/** One case on the screen at a time, turned with a cube in any state or timed by hand. */
export function useCaseAttempt({ puzzle, rotation, cube, pose, onShown, onDone }: Options) {
  const [state, setState] = useState<AttemptState>()
  const stateRef = useRef<AttemptState | undefined>(undefined)
  const run = useRef<RemoteRun | undefined>(undefined)
  const context = useRef({ puzzle, rotation, cube, pose, onShown, onDone })
  context.current = { puzzle, rotation, cube, pose, onShown, onDone }

  const commit = useCallback((next: AttemptState | undefined) => {
    stateRef.current = next
    setState(next)
  }, [])

  const begin = useCallback((record: AlgorithmRecord) => {
    if (!run.current && context.current.puzzle) run.current = new RemoteRun(context.current.puzzle, () => context.current.pose.current)
    run.current?.show(record)
    context.current.onShown()
    commit({ record, input: context.current.cube ? 'smart-cube' : 'keyboard', startedAt: performance.now(), moves: [] })
  }, [commit])

  const finish = useCallback((success: boolean, at = performance.now()) => {
    const current = stateRef.current
    if (!current || current.endedAt !== undefined) return
    const next = { ...current, success, endedAt: at }
    commit(next)
    context.current.onDone(next)
  }, [commit])

  const stop = useCallback(() => {
    run.current?.show(undefined)
    commit(undefined)
  }, [commit])

  useEffect(() => subscribeResolvedMoves((resolved) => {
    const at = performance.now()
    for (const { move } of resolved.rawMoves) {
      const current = stateRef.current
      if (!run.current?.remote || !current || current.endedAt !== undefined) return
      const outcome = run.current.turn(solverMove(move, context.current.rotation), at)
      if (outcome === 'trailing') continue
      commit({ ...current, input: 'smart-cube', recognizedAt: current.recognizedAt ?? at, moves: [...(context.current.pose.current.isLive ? run.current.remote.turned : run.current.remote.shown)] })
      if (outcome !== 'turned') finish(outcome === 'solved', at)
    }
  }), [commit, finish])

  useGap(() => {
    const { current } = stateRef
    if (current && current.endedAt === undefined) begin(current.record)
  })

  return { state, begin, finish, stop }
}
