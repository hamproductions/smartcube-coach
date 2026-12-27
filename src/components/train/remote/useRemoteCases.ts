import { useCallback, useEffect, useRef, useState } from 'react'
import type { KPuzzle } from 'cubing/kpuzzle'
import { subscribeResolvedMoves } from '../../../device/CubeConnection'
import type { AlgorithmRecord, TrainerAttempt } from '../../../domain/models'
import { updateMastery } from '../../../domain/training'
import { caseAttempt } from '../cases/attempts'
import { solverMove } from '../cases/caseState'
import { buildPass, requeueFailed, type F2lOrder } from '../f2l/queue'
import { RemoteRun } from './remoteRun'

export type RemoteResult = { id: string; record: AlgorithmRecord; success: boolean; lookMs?: number; turnMs: number }

type Options = {
  puzzle: KPuzzle | undefined
  rotation: string
  pool: AlgorithmRecord[]
  attempts: TrainerAttempt[]
  order: F2lOrder
  failedFirst: boolean
  algorithmShown: boolean
  /** False while a list is open over the case. */
  active: boolean
  onRecord: (attempt: TrainerAttempt, updated: AlgorithmRecord) => Promise<void>
}

type Machine = {
  run?: RemoteRun
  queue: AlgorithmRecord[]
  /** Cases as they are after what was done here, which the list learns a moment later. */
  updated: Map<string, AlgorithmRecord>
  before?: AlgorithmRecord
  shownAt: number
  startedAt?: number
  results: RemoteResult[]
}

/** One case after another on the screen's cube, moved by the turns of the real one. */
export function useRemoteCases(options: Options) {
  const latest = useRef(options)
  latest.current = options
  const machine = useRef<Machine>({ queue: [], updated: new Map(), shownAt: 0, results: [] })
  const [, setVersion] = useState(0)
  const [error, setError] = useState('')
  const refresh = useCallback(() => setVersion((version) => version + 1), [])

  const show = useCallback((record: AlgorithmRecord | undefined) => {
    const m = machine.current
    const { puzzle } = latest.current
    if (!m.run && puzzle) m.run = new RemoteRun(puzzle)
    m.run?.show(record && (m.updated.get(record.id) ?? latest.current.pool.find((entry) => entry.id === record.id) ?? record))
    m.shownAt = performance.now()
    m.startedAt = undefined
  }, [])

  const takeNext = useCallback(() => {
    const m = machine.current
    const { pool, attempts, order } = latest.current
    const current = m.run?.remote?.record
    if (!m.queue.length) {
      const pass = buildPass(pool, attempts, order)
      m.queue = pass.length > 1 && pass[0].id === current?.id ? [...pass.slice(1), pass[0]] : pass
    }
    if (current) m.before = current
    show(m.queue.shift())
  }, [show])

  const save = useCallback((success: boolean, at: number) => {
    const m = machine.current
    const remote = m.run?.remote
    if (!remote || m.startedAt === undefined) return
    const { record } = remote
    const byCube = remote.turns > 0
    const attempt = caseAttempt(record, latest.current.algorithmShown ? 'learn' : 'drill', {
      input: byCube ? 'smart-cube' : 'keyboard', startedAt: m.shownAt, recognizedAt: m.startedAt, endedAt: at, success, moves: [...remote.shown], hintLevel: latest.current.algorithmShown ? 3 : 0
    })
    m.results = [...m.results, { id: attempt.id, record, success, lookMs: m.startedAt - m.shownAt, turnMs: at - m.startedAt }]
    const updated = updateMastery(record, success, at - m.startedAt)
    m.updated.set(record.id, updated)
    latest.current.onRecord(attempt, updated).catch(() => setError('This attempt could not be saved. Local storage is unavailable.'))
    if (!success && latest.current.failedFirst) m.queue = requeueFailed([record, ...m.queue], 0, record).slice(1)
  }, [])

  const solved = useCallback((at: number) => {
    save(true, at)
    takeNext()
  }, [save, takeNext])

  /** Leaves the case. It counts as missed only when it was really tried. */
  const leave = useCallback((to: 'next' | 'again', at = performance.now()) => {
    const m = machine.current
    const record = m.run?.remote?.record
    if (!record) return
    const isTried = m.run?.isTried
    if (isTried) save(false, at)
    if (to === 'next') takeNext()
    else if (isTried || !m.before) show(record)
    else {
      m.queue.unshift(record)
      show(m.before)
      m.before = undefined
    }
  }, [save, show, takeNext])

  const turn = useCallback((move: string, at: number) => {
    const m = machine.current
    if (!m.run?.remote || !latest.current.active) return
    const outcome = m.run.turn(move, at)
    if (outcome === 'trailing') return
    m.startedAt ??= at
    if (outcome === 'solved') solved(at)
    else if (outcome !== 'turned') leave(outcome, at)
  }, [leave, solved])

  useEffect(() => subscribeResolvedMoves((resolved) => {
    const at = performance.now()
    for (const { move } of resolved.rawMoves) turn(solverMove(move, latest.current.rotation), at)
    refresh()
  }), [turn, refresh])

  const { puzzle, pool, order } = options
  const choice = `${order} ${pool.map((record) => record.id).join(' ')}`
  useEffect(() => {
    const m = machine.current
    m.queue = []
    if (!puzzle) return
    const current = m.run?.remote?.record.id
    if (!latest.current.pool.some((record) => record.id === current)) takeNext()
    refresh()
  }, [puzzle, choice, takeNext, refresh])

  /** What was turned or timed before a list was opened over the case is forgotten. */
  const { active } = options
  useEffect(() => {
    if (!active) return
    const record = machine.current.run?.remote?.record
    if (record) show(record)
    refresh()
  }, [active, show, refresh])

  /** Without a cube the clock is started and stopped by hand. */
  const press = useCallback(() => {
    const m = machine.current
    if (!m.run?.remote) return
    const at = performance.now()
    if (m.startedAt === undefined) m.startedAt = at
    else solved(at)
    refresh()
  }, [solved, refresh])

  const go = useCallback((to: 'next' | 'again') => {
    leave(to)
    refresh()
  }, [leave, refresh])

  const m = machine.current
  return { remote: m.run?.remote, startedAt: m.startedAt, results: m.results, error, press, go }
}
