import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { KPuzzle } from 'cubing/kpuzzle'
import { CROSS_TURNS, crossAttempt, crossOf, nextNeed, type CrossResult, type CrossStart } from '../../../coaching/crossDrill'
import { subscribeResolvedMoves } from '../../../device/CubeConnection'
import { createId } from '../../../domain/ids'
import type { TrainerAttempt } from '../../../domain/models'
import { solverMove } from '../cases/caseState'
import { CrossRun, type CrossEnd, type CrossStep } from './crossRun'
import type { Pose } from './pose'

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
}

const NOT_MADE = 'No cross could be made. Reload the page.'
const NOT_SAVED = 'This cross could not be saved. Local storage is unavailable.'

/** One cross after another on the screen's cube, moved by the turns of the real one. */
export function useCrosses(options: Options) {
  const latest = useRef(options)
  latest.current = options
  const run = useRef<CrossRun>(undefined)
  const ready = useRef(new Map<number, Promise<CrossStart>>())
  const before = useRef<CrossStart>(undefined)
  const request = useRef(0)
  const still = useRef<number>(undefined)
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
    if (!end) return
    const id = createId()
    const result = { ...end.result, isPicked: latest.current.turns !== undefined, id, at: Date.now() }
    done.current = [...done.current, result]
    setFresh(done.current)
    setLastId(id)
    latest.current.onRecord(crossAttempt(id, end.start, result, end.moves, end.shownAt)).then(() => setError((known) => (known === NOT_SAVED ? '' : known)), () => setError(NOT_SAVED))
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
        record(current.stoodStill(performance.now()))
        refresh()
      }, current.patienceMs)
      refresh()
    })
    return () => { stop(); window.clearTimeout(still.current) }
  }, [leave, record, refresh])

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
    record(current?.giveUp())
    leave(step)
  }, [leave, record])

  const forget = useCallback((id: string) => {
    done.current = done.current.filter((entry) => entry.id !== id)
    setFresh(done.current)
  }, [])

  const { current } = run
  const newest = fresh.at(-1)
  return { last: newest?.id === lastId ? newest : undefined, remote: current?.remote, start: current?.start, phase: current?.phase ?? 'look', isAnswered: current?.isAnswered ?? false, isCrossIn: current?.isCrossIn ?? false, startedAt: current?.startedAt, need: isReady ? needed() : undefined, fresh, error, answer, go, forget }
}
