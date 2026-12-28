import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { KPuzzle } from 'cubing/kpuzzle'
import { pairsAttempt, pairsStart, type PairsResult, type PairsStart } from '../../../coaching/pairsDrill'
import { subscribeResolvedMoves } from '../../../device/CubeConnection'
import { createId } from '../../../domain/ids'
import type { TrainerAttempt } from '../../../domain/models'
import { solverMove } from '../cases/caseState'
import { PairsRun, type PairsEnd } from './pairsRun'
import type { Pose } from './pose'

type Options = {
  puzzle: KPuzzle | undefined
  rotation: string
  pose: RefObject<Pose>
  /** False while a sheet is open over the cube. */
  active: boolean
  onShown: () => void
  onRecord: (attempt: TrainerAttempt) => Promise<void>
}

/** The position before a stuck pair was taken while an easy one was open, and the two pieces of the easy one. */
export type Passed = { setup: string; pieces: [string, string] }

const passedIn = ({ start, moves, result }: PairsEnd): Passed[] => result.pairs.flatMap(({ passed }) => (passed ? [{ setup: [start.setup, ...moves.slice(0, passed.after)].join(' '), pieces: passed.pieces }] : []))

/** One cube after another with its cross done, moved by the turns of the real one. */
export function usePairs(options: Options) {
  const latest = useRef(options)
  latest.current = options
  const run = useRef<PairsRun>(undefined)
  const ready = useRef<Promise<PairsStart>>(undefined)
  const request = useRef(0)
  const [fresh, setFresh] = useState<PairsResult[]>([])
  const [passed, setPassed] = useState<Passed[]>([])
  const [seen, setSeen] = useState(0)
  const [error, setError] = useState('')
  const [, setVersion] = useState(0)
  const refresh = useCallback(() => setVersion((version) => version + 1), [])

  const show = useCallback((start: PairsStart) => {
    run.current?.show(start, performance.now())
    setSeen(0)
    latest.current.onShown()
    refresh()
  }, [refresh])

  const takeNext = useCallback(async () => {
    const mine = ++request.current
    try {
      const start = await (ready.current ?? pairsStart())
      if (mine !== request.current) return
      ready.current = pairsStart()
      ready.current.catch(() => { ready.current = undefined })
      show(start)
    } catch {
      ready.current = undefined
      if (mine === request.current) setError('No cube could be made. Reload the page.')
    }
  }, [show])

  const record = useCallback((end: PairsEnd | undefined) => {
    if (!end) return
    const id = createId()
    setFresh((known) => [...known, { ...end.result, id, at: Date.now() }])
    setPassed(passedIn(end))
    latest.current.onRecord(pairsAttempt(id, end.start, end.result, end.moves, end.shownAt)).catch(() => setError('These pairs could not be saved. Local storage is unavailable.'))
  }, [])

  const leave = useCallback((to: 'next' | 'again') => {
    const start = run.current?.start
    if (to === 'again' && start) show(start)
    else void takeNext()
  }, [show, takeNext])

  useEffect(() => subscribeResolvedMoves((resolved) => {
    const { current } = run
    if (!current || !latest.current.active) return
    const at = performance.now()
    setSeen(0)
    for (const { move } of resolved.rawMoves) {
      const { to, end } = current.turn(solverMove(move, latest.current.rotation), at)
      record(end)
      if (to) leave(to)
    }
    refresh()
  }), [leave, record, refresh])

  const { puzzle, active } = options
  useEffect(() => {
    if (!puzzle || run.current) return
    run.current = new PairsRun(puzzle, () => latest.current.pose.current)
    void takeNext()
  }, [puzzle, takeNext])

  /** What was turned before a sheet was opened over the cube is forgotten. */
  useEffect(() => {
    const start = run.current?.start
    if (active && start) show(start)
  }, [active, show])

  const go = useCallback((to: 'next' | 'again') => {
    record(run.current?.giveUp())
    leave(to)
  }, [leave, record])

  const forget = useCallback((id: string) => setFresh((known) => known.filter((entry) => entry.id !== id)), [])
  /** One after the other, and then the cube in hand again. */
  const look = useCallback(() => { if (run.current?.startedAt === undefined) setSeen((count) => (count + 1) % (passed.length + 1)) }, [passed])

  const { current } = run
  return { remote: current?.remote, start: current?.start, startedAt: current?.startedAt, fresh, passed: seen ? passed[seen - 1] : undefined, error, go, look, forget }
}
