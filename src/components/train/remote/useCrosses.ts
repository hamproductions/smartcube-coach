import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { KPuzzle } from 'cubing/kpuzzle'
import { CROSS_TURNS, crossAttempt, crossOf, nextNeed, type CrossResult, type CrossStart } from '../../../coaching/crossDrill'
import { subscribeResolvedMoves } from '../../../device/CubeConnection'
import { createId } from '../../../domain/ids'
import type { TrainerAttempt } from '../../../domain/models'
import { solverMove } from '../cases/caseState'
import { CrossRun, type CrossEnd, type CrossStep } from './crossRun'
import type { Pose } from './pose'
import { useGap } from './useGap'

type Options = {
  puzzle: KPuzzle | undefined
  rotation: string
  pose: RefObject<Pose>
  /** Every cross done so far, oldest first. `undefined` until it is read. */
  history: CrossResult[] | undefined
  /** How many turns a cross takes. Without it that follows from how the last ones went. */
  turns?: number
  /** The first pair belongs to it. */
  withPair: boolean
  /** False while a sheet is open over the cross. */
  active: boolean
  onShown: () => void
  onRecord: (attempt: TrainerAttempt) => Promise<void>
  /** A miss that was none: the connection had been lost. */
  onTakeBack: (id: string) => Promise<void>
}

const NOT_MADE = 'Could not make a cross. Reload the page.'
const NOT_SAVED = 'This cross could not be saved. Free up some space on this device, or open the app outside private mode.'

/** One cross after another on the screen's cube, moved by the turns of the real one. */
export function useCrosses(options: Options) {
  const latest = useRef(options)
  latest.current = options
  const run = useRef<CrossRun>(undefined)
  const ready = useRef(new Map<number, Promise<CrossStart>>())
  const before = useRef<CrossStart>(undefined)
  const request = useRef(0)
  const still = useRef<number>(undefined)
  /** The cross on the screen ran out only because the connection was lost. */
  const isOutByGap = useRef(false)
  const [fresh, setFresh] = useState<CrossResult[]>([])
  const done = useRef<CrossResult[]>([])
  /** The one done last, for as long as it is not deleted. */
  const [lastId, setLastId] = useState<string>()
  const [error, setError] = useState('')
  const [, setVersion] = useState(0)
  const refresh = useCallback(() => setVersion((version) => version + 1), [])

  const needed = useCallback(() => latest.current.turns ?? nextNeed([...latest.current.history ?? [], ...done.current.filter((entry) => !latest.current.history?.some(({ id }) => id === entry.id))].filter((entry) => Boolean(entry.isWithPair) === latest.current.withPair)), [])

  const prepared = useCallback((need: number) => {
    const known = ready.current.get(need) ?? crossOf(need)
    ready.current.set(need, known)
    known.catch(() => ready.current.delete(need))
    return known
  }, [])

  const show = useCallback((start: CrossStart, isAskedFor = false) => {
    if (run.current) run.current.isWithPair = latest.current.withPair
    run.current?.show(start, performance.now(), isAskedFor)
    latest.current.onShown()
    refresh()
  }, [refresh])

  const takeNext = useCallback(async () => {
    const mine = ++request.current
    const need = needed()
    try {
      const start = await prepared(need)
      if (mine !== request.current) return
      ready.current.delete(need)
      setError((known) => (known === NOT_MADE ? '' : known))
      before.current = run.current?.start
      show(start)
      for (const near of [need, need + 1, need - 1]) if (CROSS_TURNS.some((turns) => turns === near)) await prepared(near)
    } catch {
      if (mine === request.current) setError(NOT_MADE)
    }
  }, [needed, prepared, show])

  const record = useCallback((end: CrossEnd | undefined) => {
    if (!end) return undefined
    const id = createId()
    const result = { ...end.result, isPicked: latest.current.turns !== undefined, id, at: Date.now() }
    done.current = [...done.current, result]
    setFresh(done.current)
    setLastId(id)
    const saved = latest.current.onRecord(crossAttempt(id, end.start, result, end.moves, end.shownAt)).then(() => setError((known) => (known === NOT_SAVED ? '' : known)), () => setError(NOT_SAVED))
    return { id, saved }
  }, [])

  const leave = useCallback((to: CrossStep) => {
    const start = run.current?.start
    if (to === 'next' || !start) return void takeNext()
    request.current += 1
    if (to === 'answer') {
      show(start)
      run.current?.answer(performance.now())
      latest.current.onShown()
      return refresh()
    }
    if (to === 'again' || !before.current) return show(start, true)
    ready.current.set(start.need, Promise.resolve(start))
    run.current?.showSolved(before.current, performance.now())
    before.current = undefined
    latest.current.onShown()
    refresh()
  }, [show, takeNext, refresh])

  const forget = useCallback((id: string) => {
    done.current = done.current.filter((entry) => entry.id !== id)
    setFresh(done.current)
  }, [])

  const takeBack = useCallback(({ id, saved }: NonNullable<ReturnType<typeof record>>) => {
    forget(id)
    void saved.then(() => latest.current.onTakeBack(id)).catch(() => setError(NOT_SAVED))
  }, [forget])

  const doubt = useGap(() => {
    window.clearTimeout(still.current)
    const isOut = isOutByGap.current
    isOutByGap.current = false
    const { current } = run
    if (!current?.start || current.isOver || !latest.current.active) return
    if (current.phase === 'open' && (!isOut || current.isAnswered)) return
    // Once the cross is in, it has been seen to its end, and a second try would be no plan.
    if (current.isCrossIn) return void takeNext()
    current.startOver(performance.now())
    latest.current.onShown()
    refresh()
  })

  useEffect(() => {
    const stop = subscribeResolvedMoves((resolved) => {
      const { current } = run
      if (!current || !latest.current.active) return
      const at = performance.now()
      for (const { move } of resolved.rawMoves) {
        const { to, end } = current.turn(solverMove(move, latest.current.rotation), at)
        record(end)
        if (to) leave(to)
      }
      window.clearTimeout(still.current)
      still.current = window.setTimeout(() => {
        const missed = record(current.stoodStill(performance.now()))
        if (missed) {
          doubt(() => {
            isOutByGap.current = true
            takeBack(missed)
          })
        }
        refresh()
      }, current.patienceMs)
      refresh()
    })
    return () => { stop(); window.clearTimeout(still.current) }
  }, [doubt, leave, record, refresh, takeBack])

  const { puzzle, history, turns, withPair, active } = options
  const isReady = Boolean(puzzle && history)
  useEffect(() => {
    if (!isReady || !puzzle) return
    run.current ??= new CrossRun(puzzle, () => latest.current.pose.current)
    const { start } = run.current
    if (start?.need !== needed()) void takeNext()
    else show(start)
  }, [isReady, puzzle, turns, withPair, needed, takeNext, show])

  /** What was turned before a sheet was opened over the cross is forgotten. */
  useEffect(() => {
    window.clearTimeout(still.current)
    const start = run.current?.start
    if (!active && run.current?.isCrossIn) record(run.current.giveUp())
    if (active && start) show(start)
  }, [active, record, show])

  useEffect(() => () => { if (run.current?.isCrossIn) record(run.current.giveUp()) }, [record])

  const answer = useCallback(() => {
    if (run.current?.isCrossIn) record(run.current.giveUp())
    run.current?.answer(performance.now())
    latest.current.onShown()
    refresh()
  }, [record, refresh])

  const go = useCallback((to: 'next' | 'again') => {
    const { current } = run
    const step = to === 'again' && current ? current.back : to
    const missed = record(current?.giveUp())
    if (missed) doubt(() => takeBack(missed))
    leave(step)
  }, [doubt, leave, record, takeBack])

  const { current } = run
  const newest = fresh.at(-1)
  return { last: newest?.id === lastId ? newest : undefined, remote: current?.remote, start: current?.start, phase: current?.phase ?? 'look', isAnswered: current?.isAnswered ?? false, isCrossIn: current?.isCrossIn ?? false, startedAt: current?.startedAt, need: isReady ? needed() : undefined, fresh, error, answer, go, forget }
}
