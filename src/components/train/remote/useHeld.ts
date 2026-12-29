import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { KPuzzle } from 'cubing/kpuzzle'
import { FIVE, heldAttempt, isHeld, type HeldCase, type HeldResult } from '../../../coaching/heldDrill'
import { subscribeResolvedMoves } from '../../../device/CubeConnection'
import { createId } from '../../../domain/ids'
import type { TrainerAttempt } from '../../../domain/models'
import { solverMove } from '../cases/caseState'
import { HeldRun, type HeldEnd } from './heldRun'
import type { Pose } from './pose'
import { useGap } from './useGap'

type Options = {
  puzzle: KPuzzle | undefined
  rotation: string
  pose: RefObject<Pose>
  /** The dearest first. `undefined` until the solves are read. */
  cases: HeldCase[] | undefined
  /** False while a sheet is open over the cube. */
  active: boolean
  onShown: () => void
  onRecord: (attempt: TrainerAttempt) => Promise<void>
  onTakeBack: (id: string) => Promise<void>
}

const NOT_SAVED = 'This pair could not be saved. Free up some space on this device, or open the app outside private mode.'

/** Five pairs make a round. One that was turned round for comes again at once with a way beside it, and first in the next round. */
export function useHeld(options: Options) {
  const latest = useRef(options)
  latest.current = options
  const run = useRef<HeldRun>(undefined)
  const queue = useRef<HeldCase[]>([])
  const missed = useRef<HeldCase[]>([])
  const tried = useRef(0)
  const [marks, setMarks] = useState<boolean[]>([])
  const latestMarks = useRef(marks)
  latestMarks.current = marks
  const [isHelped, setIsHelped] = useState(false)
  const [fresh, setFresh] = useState<HeldResult[]>([])
  const [last, setLast] = useState<HeldResult & { isOwn: boolean; isAgain: boolean }>()
  const [error, setError] = useState('')
  const [shows, setShows] = useState(0)
  const [, setVersion] = useState(0)
  const refresh = useCallback(() => setVersion((version) => version + 1), [])

  const show = useCallback((shown: HeldCase, withHelp = false) => {
    run.current?.show(shown, performance.now(), withHelp)
    setIsHelped(withHelp)
    setShows((count) => count + 1)
  }, [])

  /** The cube on the screen has the new pair by now. Set upright any earlier, the old one would be seen in the new hold for a moment. */
  useEffect(() => { if (shows) latest.current.onShown() }, [shows])

  const takeNext = useCallback(() => {
    const cases = latest.current.cases ?? []
    if (!queue.current.length) {
      const before = run.current?.shown?.record.id
      queue.current = cases.length > 1 && cases[0].record.id === before ? [...cases.slice(1), cases[0]] : [...cases]
    }
    const next = queue.current.shift()
    if (next) show(next)
  }, [show])

  const record = useCallback((end: HeldEnd | undefined, isAgain: boolean) => {
    if (!end) return undefined
    const before = { marks: latestMarks.current, missed: missed.current, tried: tried.current }
    const { shown, result } = end
    const id = createId()
    const entry = { ...result, id, at: Date.now(), caseId: shown.record.id }
    setFresh((known) => [...known, entry])
    setLast({ ...entry, isOwn: shown.isOwn, isAgain })
    if (!isHeld(result) && !missed.current.includes(shown)) missed.current = [...missed.current, shown]
    if (!result.isHelped) {
      setMarks((known) => [...(known.length >= FIVE ? [] : known), isHeld(result)])
      tried.current += 1
      if (tried.current % FIVE === 0) {
        queue.current = [...missed.current, ...queue.current.filter((entry) => !missed.current.includes(entry))]
        missed.current = []
      }
    }
    const saved = latest.current.onRecord(heldAttempt(id, shown.record, result, end.moves, end.shownAt)).then(() => setError((known) => (known === NOT_SAVED ? '' : known)), () => setError(NOT_SAVED))
    return { id, before, saved }
  }, [])

  const leave = useCallback((to: 'next' | 'again') => {
    const shown = run.current?.shown
    if (to === 'next' || !shown) takeNext()
    else show(shown, isHelped)
  }, [isHelped, show, takeNext])

  /** The same pair from its beginning, without a result. */
  const startOver = useCallback(() => {
    const shown = run.current?.shown
    if (shown) show(shown, isHelped)
  }, [isHelped, show])

  useEffect(() => subscribeResolvedMoves((resolved) => {
    const { current } = run
    // Without the gyroscope nobody could say whether the pair counts.
    if (!current || !latest.current.active || !latest.current.pose.current.isLive) return
    if (current.isCut) {
      const isUnderWay = current.startedAt !== undefined
      startOver()
      if (isUnderWay) return refresh()
    }
    const at = performance.now()
    for (const { move } of resolved.rawMoves) {
      const { to, end } = current.turn(solverMove(move, latest.current.rotation), at)
      const isRound = end?.result.success && end.result.isRound && !end.result.isHelped
      record(end, Boolean(isRound) || to === 'again')
      if (to) leave(to)
      else if (end) {
        if (isRound) show(end.shown, true)
        else takeNext()
      }
    }
    refresh()
  }), [leave, record, refresh, show, startOver, takeNext])

  const { puzzle, cases, active } = options
  useEffect(() => {
    if (!puzzle || !cases?.length || run.current) return
    run.current = new HeldRun(puzzle, () => latest.current.pose.current)
    takeNext()
  }, [puzzle, cases, takeNext])

  /** What was turned before a sheet was opened over the cube is forgotten. */
  useEffect(() => {
    const shown = run.current?.shown
    if (active && shown) show(shown, isHelped)
  }, [active, show])

  const forget = useCallback((id: string) => {
    setFresh((known) => known.filter((entry) => entry.id !== id))
    setLast((known) => (known?.id === id ? undefined : known))
  }, [])

  /** A miss that was none: the connection had been lost. */
  const takeBack = useCallback(({ id, before, saved }: NonNullable<ReturnType<typeof record>>) => {
    forget(id)
    setMarks(before.marks)
    tried.current = before.tried
    missed.current = before.missed
    void saved.then(() => latest.current.onTakeBack(id)).catch(() => setError(NOT_SAVED))
  }, [forget])

  const doubt = useGap(startOver)

  const go = useCallback((to: 'next' | 'again') => {
    const missed = record(run.current?.leave(performance.now()), to === 'again')
    if (missed) doubt(() => takeBack(missed))
    leave(to)
  }, [doubt, leave, record, takeBack])

  const help = useCallback(() => {
    run.current?.help()
    setIsHelped(true)
  }, [])


  const { current } = run
  return { shown: current?.shown, remote: current?.remote, startedAt: current?.startedAt, isHelped, marks, fresh, last, error, go, help, forget }
}
