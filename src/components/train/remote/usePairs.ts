import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { KPuzzle } from 'cubing/kpuzzle'
import { pairsAttempt, pairsStart, type PairsResult, type PairsStart } from '../../../coaching/pairsDrill'
import { orderDrillDone } from '../../../coaching/run/savedRun'
import { subscribeResolvedMoves } from '../../../device/CubeConnection'
import { createId } from '../../../domain/ids'
import type { TrainerAttempt } from '../../../domain/models'
import { solverMove } from '../cases/caseState'
import { PairsRun, type PairsEnd, type PairsStep } from './pairsRun'
import type { Pose } from './pose'
import { useGap } from './useGap'

type Options = {
  puzzle: KPuzzle | undefined
  rotation: string
  pose: RefObject<Pose>
  /** False while a sheet is open over the cube. */
  active: boolean
  onShown: () => void
  onRecord: (attempt: TrainerAttempt) => Promise<void>
  onTakeBack: (id: string) => Promise<void>
}

const NOT_MADE = 'Could not set up the pairs. Reload the page.'
const NOT_SAVED = 'These pairs could not be saved. Free up some space on this device, or open the app outside private mode.'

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
  /** The cube done last, for as long as it is not deleted. */
  const [last, setLast] = useState<PairsResult & { moments: Passed[] }>()
  const [seen, setSeen] = useState(0)
  /** Which of its moments was looked at last, while turns close the view again. */
  const lookedAt = useRef(0)
  const [error, setError] = useState('')
  const [, setVersion] = useState(0)
  const refresh = useCallback(() => setVersion((version) => version + 1), [])

  const closeView = useCallback(() => {
    setSeen(0)
    lookedAt.current = 0
  }, [])

  const show = useCallback((start: PairsStart) => {
    run.current?.show(start, performance.now())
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
      closeView()
      setError((known) => (known === NOT_MADE ? '' : known))
      show(start)
    } catch {
      ready.current = undefined
      if (mine === request.current) setError(NOT_MADE)
    }
  }, [closeView, show])

  const record = useCallback((end: PairsEnd | undefined) => {
    if (!end) return undefined
    const id = createId()
    const result = { ...end.result, id, at: Date.now() }
    setFresh((known) => [...known, result])
    setLast({ ...result, moments: passedIn(end) })
    lookedAt.current = 0
    void orderDrillDone().catch(() => undefined)
    const saved = latest.current.onRecord(pairsAttempt(id, end.start, end.result, end.moves, end.shownAt)).then(() => setError((known) => (known === NOT_SAVED ? '' : known)), () => setError(NOT_SAVED))
    return { id, saved }
  }, [])

  const moments = last?.moments.length ?? 0
  /** One after the other, and then the cube in hand again. */
  const look = useCallback(() => {
    if (run.current?.startedAt !== undefined) return
    lookedAt.current = (lookedAt.current + 1) % (moments + 1)
    setSeen(lookedAt.current)
  }, [moments])

  const leave = useCallback((to: PairsStep) => {
    const start = run.current?.start
    if (to === 'next' || !start) return void takeNext()
    request.current += 1
    show(start)
    if (to === 'look') look()
    else closeView()
  }, [closeView, look, show, takeNext])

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
    if (!active) record(run.current?.giveUp())
    if (active && start) show(start)
  }, [active, record, show])

  useEffect(() => () => { record(run.current?.giveUp()) }, [record])

  const doubt = useGap(() => {
    const { current } = run
    if (current?.start && !current.isOver) show(current.start)
  })

  const forget = useCallback((id: string) => {
    setFresh((known) => known.filter((entry) => entry.id !== id))
    setLast((known) => (known?.id === id ? undefined : known))
    closeView()
  }, [closeView])

  const go = useCallback((to: 'next' | 'again') => {
    const missed = record(run.current?.giveUp())
    // A miss that was none: the connection had been lost.
    if (missed) {
      doubt(() => {
        forget(missed.id)
        void missed.saved.then(() => latest.current.onTakeBack(missed.id)).catch(() => setError(NOT_SAVED))
      })
    }
    leave(to)
  }, [doubt, forget, leave, record])

  const { current } = run
  return { turned: current?.turned ?? [], start: current?.start, startedAt: current?.startedAt, fresh, last, passed: seen ? last?.moments[seen - 1] : undefined, error, go, look, forget }
}
