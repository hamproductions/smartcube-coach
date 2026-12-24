import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { KPuzzle } from 'cubing/kpuzzle'
import { subscribeResolvedMoves, subscribeTrackerReset, suspendSolveCapture, trackedPattern } from '../../device/CubeConnection'
import { subscribeSolveRecorded } from '../../device/recordCapture'
import { heldFrame, optimalCrossFrom } from '../../domain/crossPlan'
import { patternToPlayerAlg } from '../../domain/cubedex/scramble'
import type { AlgorithmRecord } from '../../domain/models'
import { repositories } from '../../storage/database'
import { RunEngine, type RunState } from './engine'
import { saveRun, type SavedRun } from './savedRun'
import { mixingTurns } from './setups'
import { TurnClock } from './turnClock'

const upright = heldFrame('')
const FIRST_LOOK_MS = 2500

function usualSee(seen: number[]) {
  if (seen.length < 4) return FIRST_LOOK_MS
  const sorted = [...seen].sort((left, right) => left - right)
  return Math.min(FIRST_LOOK_MS, Math.max(1200, sorted[Math.floor(sorted.length / 2)] * 1.6))
}

const describe = (pattern: Parameters<typeof patternToPlayerAlg>[0]) => {
  try { return patternToPlayerAlg(pattern) } catch { return '' }
}

const idle: RunState = { phase: 'routing', blockIndex: 0, rep: 0, results: [], skipped: 0 }
const never = () => () => undefined

export function useCoachRun(saved: SavedRun, puzzle: KPuzzle | undefined, rotation: string, records: Map<string, AlgorithmRecord> | undefined) {
  const [engine, setEngine] = useState<RunEngine>()
  const failed = useRef<(message: string) => void>(() => undefined)
  const [error, setError] = useState('')
  failed.current = setError

  useEffect(() => {
    if (!puzzle || !records) return
    const clock = new TurnClock()
    const seen: number[] = []
    const progress = () => {
      const { blockIndex, rep, results, skipped, phase } = run.snapshot
      return { ...saved, progress: { blockIndex, rep, results, skipped }, finished: phase === 'finished' }
    }
    const store = (work: Promise<unknown>) => {
      void work.catch((reason: unknown) => failed.current(reason instanceof Error ? reason.message : 'This rep could not be saved'))
    }
    const run = new RunEngine(saved.plan, {
      puzzle,
      rotation,
      now: () => performance.now(),
      wallClock: () => Date.now(),
      livePattern: trackedPattern,
      mix: () => mixingTurns(),
      describe,
      caseRecord: (id) => records.get(id),
      shortestCross: async (from) => {
        const moves = await optimalCrossFrom(from, upright)
        return moves ? { turns: moves.length, moves } : undefined
      },
      onRep: (result, attempt) => {
        if (result.seeMs !== undefined) seen.push(result.seeMs)
        store(repositories.attempts.put(attempt))
      },
      onDrilling: (active) => { void suspendSolveCapture(active) },
      usualSeeMs: () => usualSee(seen)
    }, saved.progress)

    const place = ({ results, blockIndex, rep, phase }: RunState) => `${results.length}/${blockIndex}/${rep}/${phase === 'finished'}`
    let kept = place(run.snapshot)
    const stops = [
      subscribeResolvedMoves((resolved) => {
        const at = performance.now()
        if (run.snapshot.phase !== 'turning') clock.reset()
        run.onTurn(resolved.pattern, resolved.rawMoves.map((raw) => ({ move: raw.move, at: clock.stamp(raw.cubeTimestamp, at) })))
      }),
      subscribeSolveRecorded(({ record, stages }) => run.onSolve(record, stages)),
      subscribeTrackerReset(() => run.restartRep()),
      run.subscribe(() => {
        const next = place(run.snapshot)
        if (next === kept) return
        kept = next
        store(saveRun(progress()))
      })
    ]
    setEngine(run)
    run.begin()
    return () => {
      for (const stop of stops) stop()
      run.stop()
      setEngine(undefined)
    }
  }, [saved, puzzle, rotation, records])

  const state = useSyncExternalStore(engine?.subscribe ?? never, () => engine?.snapshot ?? idle)
  return { engine, state, error }
}
