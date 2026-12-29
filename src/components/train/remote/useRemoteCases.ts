import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { KPuzzle } from 'cubing/kpuzzle'
import { subscribeResolvedMoves } from '../../../device/CubeConnection'
import { createId } from '../../../domain/ids'
import type { AlgorithmRecord, TrainerAttempt } from '../../../domain/models'
import { updateMastery } from '../../../domain/training'
import { caseAttempt } from '../cases/attempts'
import { anyTop, solverMove, withTopTurned, type Top } from '../cases/caseState'
import { buildPass, requeueFailed, type F2lOrder } from '../f2l/queue'
import { OUT_OF_PLAN_MS, TRIED } from './crossRun'
import type { Pose } from './pose'
import { useGap } from './useGap'
import { RemoteRun } from './remoteRun'
import { asCovered, asPartOfRun, bestTurn, type RemoteResult } from './savedResults'

/** After a run is over, turning goes on for a moment. A turn after this long starts the next run. */
const REST_MS = 1000
/** Longer than this is a break, not a look at a case. */
const LONGEST_LOOK_MS = 10_000

type Options = {
  puzzle: KPuzzle | undefined
  rotation: string
  pose: RefObject<Pose>
  pool: AlgorithmRecord[]
  attempts: TrainerAttempt[]
  /** Everything done in this set so far, for the best time of a case. */
  history: RemoteResult[]
  order: F2lOrder
  failedFirst: boolean
  /** Every case once, against one clock. */
  isRun: boolean
  /** Covered from the first turn, and the look is on the clock. */
  isCovered: boolean
  /** The plan ran out under the cover. */
  onOut: (caseId: string | undefined) => void
  algorithmShown: (caseId: string) => boolean
  /** False while a list is open over the case. */
  active: boolean
  onShown: () => void
  onRecord: (attempt: TrainerAttempt, updated: AlgorithmRecord) => Promise<void>
  /** A miss that was none: the connection had been lost. The case is again as it was before. */
  onTakeBack: (id: string, before: AlgorithmRecord) => Promise<void>
}

export type RunInHand = { id: string; cases: number; results: RemoteResult[]; startedAt?: number; endedAt?: number }

type Machine = {
  hands?: RemoteRun
  queue: AlgorithmRecord[]
  /** Cases as they are after what was done here, which the list learns a moment later. */
  updated: Map<string, AlgorithmRecord>
  before?: AlgorithmRecord
  /** The case in hand as it is stored. On the screen its top may be turned. */
  record?: AlgorithmRecord
  top: Top
  /** It was uncovered and has been counted. */
  isOut?: boolean
  shownAt: number
  startedAt?: number
  /** Timed by hand from the moment it was shown: nobody knows how long the look was. */
  isLookUnknown?: boolean
  lastTurnAt: number
  results: RemoteResult[]
  run?: RunInHand
  /** The cases the run is made of. */
  runOf?: string
}

const idsOf = (pool: AlgorithmRecord[]) => pool.map((record) => record.id).join(' ')

/** One case after another on the screen's cube, moved by the turns of the real one. */
export function useRemoteCases(options: Options) {
  const latest = useRef(options)
  latest.current = options
  const machine = useRef<Machine>({ queue: [], updated: new Map(), top: '', shownAt: 0, lastTurnAt: 0, results: [] })
  const patience = useRef<number>(undefined)
  const [, setVersion] = useState(0)
  const [error, setError] = useState('')
  const refresh = useCallback(() => setVersion((version) => version + 1), [])

  const show = useCallback((record: AlgorithmRecord | undefined) => {
    const m = machine.current
    const { puzzle, pose, pool, onShown } = latest.current
    if (!m.hands && puzzle) m.hands = new RemoteRun(puzzle, () => pose.current)
    const isAgain = record !== undefined && record.id === m.record?.id
    m.record = record && (m.updated.get(record.id) ?? pool.find((entry) => entry.id === record.id) ?? record)
    if (!latest.current.isCovered) m.top = ''
    else if (!isAgain) m.top = anyTop()
    m.hands?.show(m.record && withTopTurned(m.record, m.top))
    if (m.isOut) latest.current.onOut(undefined)
    m.isOut = false
    window.clearTimeout(patience.current)
    m.shownAt = performance.now()
    m.startedAt = undefined
    m.isLookUnknown = false
    onShown()
  }, [])

  const beginRun = useCallback(() => {
    const m = machine.current
    const { pool, attempts } = latest.current
    m.queue = buildPass(pool, attempts, 'random')
    m.runOf = idsOf(pool)
    m.run = { id: createId(), cases: pool.length, results: [] }
    m.before = undefined
    show(m.queue.shift())
  }, [show])

  const takeNext = useCallback((at = performance.now()) => {
    const m = machine.current
    const { pool, attempts, order } = latest.current
    const current = m.record
    m.record = undefined
    if (m.run) {
      if (!m.queue.length) m.run = { ...m.run, endedAt: at }
      show(m.queue.shift())
      return
    }
    if (!m.queue.length) {
      const pass = buildPass(pool, attempts, order)
      m.queue = pass.length > 1 && pass[0].id === current?.id ? [...pass.slice(1), pass[0]] : pass
    }
    if (current) m.before = current
    show(m.queue.shift())
  }, [show])

  const save = useCallback((success: boolean, at: number) => {
    const m = machine.current
    const remote = m.hands?.remote
    if (!remote) return
    const { record } = m
    if (!record || m.isOut) return
    const { queue } = m
    const { history, failedFirst, onRecord } = latest.current
    const isShown = latest.current.algorithmShown(record.id)
    const startedAt = m.startedAt ?? at
    const attempt = caseAttempt(record, isShown ? 'learn' : 'drill', {
      input: remote.turns ? 'smart-cube' : 'keyboard', startedAt: m.shownAt, recognizedAt: m.isLookUnknown ? undefined : startedAt, endedAt: at, success, moves: [...remote.shown], hintLevel: isShown ? 3 : 0
    })
    const turnMs = at - startedAt
    const best = bestTurn([...history, ...m.results], record.id)
    const result: RemoteResult = { id: attempt.id, record, success, lookMs: m.isLookUnknown ? undefined : startedAt - m.shownAt, turnMs, at: Date.now(), isCovered: latest.current.isCovered && !isShown, isBest: success && best !== undefined && turnMs < best }
    m.results = [...m.results, result]
    if (m.run) m.run = { ...m.run, results: [...m.run.results, result] }
    const updated = updateMastery(record, success, turnMs)
    m.updated.set(record.id, updated)
    const finish = m.run && !m.queue.length ? { totalMs: at - (m.run.startedAt ?? at), solved: m.run.results.filter((entry) => entry.success).length } : undefined
    const saved = onRecord(m.run ? asPartOfRun(attempt, m.run.id, m.run.cases, finish) : result.isCovered ? asCovered(attempt) : attempt, updated).catch(() => setError('This attempt could not be saved. Free up some space on this device, or open the app outside private mode.'))
    if (!success && failedFirst && !m.run) m.queue = requeueFailed([record, ...m.queue], 0, record).slice(1)
    return { id: attempt.id, record, queue, saved }
  }, [])

  /** A miss that was none: the connection had been lost. */
  const takeBack = useCallback(({ id, record, queue, saved }: NonNullable<ReturnType<typeof save>>) => {
    const m = machine.current
    m.results = m.results.filter((result) => result.id !== id)
    m.updated.set(record.id, record)
    if (m.isOut && m.record?.id === record.id) {
      m.queue = queue
      if (latest.current.active) show(m.record)
    }
    void saved.then(() => latest.current.onTakeBack(id, record)).catch(() => setError('This attempt could not be undone. Free up some space on this device, or open the app outside private mode.'))
  }, [show])

  const doubt = useGap(() => {
    const m = machine.current
    if (!m.record || m.isOut || (!latest.current.active && !m.run)) return
    // The clock of a run leaves out all that belongs to the case that starts over.
    if (m.run?.startedAt !== undefined) m.run = { ...m.run, startedAt: m.run.results.length ? m.run.startedAt + performance.now() - m.shownAt : undefined }
    show(m.record)
    refresh()
  })

  const solved = useCallback((at: number) => {
    save(true, at)
    takeNext(at)
  }, [save, takeNext])

  /** Leaves the case. It counts as missed only when it was really tried, and in a run always. */
  const leave = useCallback((to: 'next' | 'again', at = performance.now(), isByTurn = false) => {
    const m = machine.current
    const { record } = m
    if (!record || !m.hands?.remote) return
    if (m.run) {
      if (to === 'again') return show(record)
      save(false, at)
      return takeNext(at)
    }
    const isTried = (m.hands?.tried ?? 0) >= (latest.current.isCovered ? TRIED : 1)
    const missed = isTried ? save(false, at) : undefined
    if (missed && !isByTurn) doubt(() => takeBack(missed))
    if (to === 'next') takeNext()
    else if (isTried || !m.before) show(record)
    else {
      m.queue.unshift(record)
      show(m.before)
      m.before = undefined
    }
  }, [doubt, save, show, takeBack, takeNext])

  const start = useCallback((at: number) => {
    const m = machine.current
    if (latest.current.isCovered && m.startedAt === undefined) m.isLookUnknown = at - m.shownAt > LONGEST_LOOK_MS
    m.startedAt ??= at
    if (m.run && m.run.startedAt === undefined) m.run = { ...m.run, startedAt: at }
  }, [])

  /** Nobody who knows what comes next stands still for so long. One turn is a cube being picked up. */
  const runOut = useCallback((at: number) => {
    const m = machine.current
    const { active, algorithmShown, onOut } = latest.current
    if (!active || !m.record || m.isOut || m.startedAt === undefined || algorithmShown(m.record.id)) return
    if ((m.hands?.remote?.turns ?? 0) < TRIED) show(m.record)
    else {
      const missed = save(false, at)
      if (missed) doubt(() => takeBack(missed))
      m.isOut = true
      onOut(m.record.id)
    }
    refresh()
  }, [doubt, save, show, refresh, takeBack])

  const turn = useCallback((move: string, at: number) => {
    const m = machine.current
    if (!m.hands || !latest.current.active) return
    const still = at - m.lastTurnAt
    m.lastTurnAt = at
    if (!m.hands.remote) {
      if (m.run?.endedAt !== undefined && still > REST_MS) beginRun()
      return
    }
    const outcome = m.hands.turn(move, at)
    if (outcome === 'trailing') return
    start(at)
    if (outcome === 'solved') solved(at)
    else if (outcome !== 'turned') leave(outcome, at, true)
    else if (latest.current.isCovered) {
      window.clearTimeout(patience.current)
      patience.current = window.setTimeout(() => runOut(at), OUT_OF_PLAN_MS)
    }
  }, [beginRun, leave, solved, start, runOut])

  useEffect(() => subscribeResolvedMoves((resolved) => {
    const at = performance.now()
    for (const { move } of resolved.rawMoves) turn(solverMove(move, latest.current.rotation), at)
    refresh()
  }), [turn, refresh])

  const { puzzle, pool, order, isRun, isCovered, active } = options
  /** While something else was open, cases may have been practised there. */
  useEffect(() => {
    if (active) machine.current.updated.clear()
  }, [active])

  const cases = idsOf(pool)
  useEffect(() => {
    const m = machine.current
    if (!puzzle) return
    if (isRun && pool.length) {
      if (active && (!m.run || m.runOf !== cases)) beginRun()
      return refresh()
    }
    m.queue = []
    m.run = undefined
    if (!latest.current.pool.some((record) => record.id === m.record?.id)) takeNext()
    refresh()
  }, [puzzle, cases, order, isRun, active, beginRun, takeNext, refresh])

  /** What was turned or timed before a list was opened over the case is forgotten. */
  useEffect(() => {
    if (!active || latest.current.isRun) return
    const { record } = machine.current
    if (record) show(record)
    refresh()
  }, [active, isCovered, show, refresh])

  useEffect(() => () => window.clearTimeout(patience.current), [])

  /** Without a cube the clock is started and stopped by hand. */
  const press = useCallback(() => {
    const m = machine.current
    const at = performance.now()
    if (m.run?.endedAt !== undefined) beginRun()
    else if (!m.hands?.remote) return
    else if (m.run ? m.run.startedAt === undefined : m.startedAt === undefined) start(at)
    else {
      m.isLookUnknown ||= m.startedAt === undefined
      m.startedAt ??= m.shownAt
      solved(at)
    }
    refresh()
  }, [beginRun, solved, start, refresh])

  const go = useCallback((to: 'next' | 'again') => {
    leave(to)
    refresh()
  }, [leave, refresh])

  const forget = useCallback((id: string) => {
    const m = machine.current
    m.results = m.results.filter((result) => result.id !== id)
    refresh()
  }, [refresh])

  const m = machine.current
  const isInHand = isCovered && m.startedAt !== undefined && !m.isOut && !(m.record && options.algorithmShown(m.record.id))
  return { remote: m.hands?.remote, isHidden: isInHand, isOut: Boolean(m.isOut), startedAt: m.isOut ? undefined : isInHand && !m.isLookUnknown ? m.shownAt : m.startedAt, results: m.results, run: m.run, error, press, go, forget }
}
