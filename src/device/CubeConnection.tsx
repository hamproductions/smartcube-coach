import type { KPattern } from 'cubing/kpuzzle'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { CubeEvent, CubeInputHandle, CubeInputSource } from './inputSource'
import { warmAnalysis } from '../domain/analyseOffThread'
import { generateScramble, isSolvedPattern } from '../domain/scramble'
import { getScrambleToSolution } from '../domain/cubedex/scramble'
import { Alg } from 'cubing/alg'
import { CubedexMoveTracker, type ResolvedCubeMove } from './cubedex/moveTracker'
import { CubeMemory, turnsBetween } from './cubeMemory'
import { useKeepAwake } from './keepAwake'
import { reconnectDecision, reconnectDelayMs, recordDrop } from './reconnect'
import { lastCubeSource } from './sources'
import { CubedexSolveTracker, type SolveTrackerSnapshot } from './cubedex/solveTracker'
import { CaptureSession, type CaptureSnapshot } from './capture'
import { recordCompletedCapture } from './recordCapture'
import { provenanceOfSource, sharedCoachSession } from '../coaching/session/coachSessionSink'
import { useCoachSessionWiring } from '../coaching/session/useCoachSessionWiring'

type Listener = (event: CubeEvent) => void | Promise<void>

export type CubeConnectionValue = {
  handle?: CubeInputHandle
  status: string
  connecting: boolean
  /** Looking for the known cube by itself. */
  searching: boolean
  batteryLevel?: number
  connect(source: CubeInputSource): Promise<CubeInputHandle | undefined>
  disconnect(): Promise<void>
  subscribe(listener: Listener): () => void
  setStatus(status: string): void
}

// Held on globalThis so a hot module replacement — which re-evaluates this file while the
// mounted provider keeps the OLD context object — cannot leave consumers reading a brand-new,
// empty context and throwing "must be used inside CubeConnectionProvider". That crash took
// the whole solve page down mid-session during development.
const contextKey = '__smartCubeConnectionContext'
const globalScope = globalThis as typeof globalThis & {
  [contextKey]?: ReturnType<typeof createContext<CubeConnectionValue | undefined>>
}
const CubeConnectionContext = globalScope[contextKey]
  ?? (globalScope[contextKey] = createContext<CubeConnectionValue | undefined>(undefined))

const LOOKING = 'Looking for your cube. Turn a side to wake it up.'
const GAVE_UP = 'Your cube did not come back. Turn a side and press Connect cube.'
export const SOLVE_LOST = 'Contact was lost during that solve, so it does not count. Here is a new scramble from where your cube is.'
const SEARCH_MS = 10 * 60_000
const LONGEST_WAIT_MS = 5000
const REPORT_MS = 2000

const pause = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms) })
const inSight = () => document.visibilityState === 'visible' ? Promise.resolve() : new Promise<void>((resolve) => {
  const check = () => {
    if (document.visibilityState !== 'visible') return
    document.removeEventListener('visibilitychange', check)
    resolve()
  }
  document.addEventListener('visibilitychange', check)
})

export function CubeConnectionProvider({ children }: { children: ReactNode }) {
  const [handle, setHandle] = useState<CubeInputHandle>()
  const [status, setStatus] = useState('No cube connected')
  const [connecting, setConnecting] = useState(false)
  const [searching, setSearching] = useState(false)
  const [batteryLevel, setBatteryLevel] = useState<number>()
  const listeners = useRef(new Set<Listener>())
  const handleRef = useRef<CubeInputHandle | undefined>(undefined)
  const search = useRef(0)
  const drops = useRef<number[]>([])
  const held = useRef<CubeEvent[] | null>(null)
  const comeBack = useRef<(source: CubeInputSource) => void>(() => undefined)
  useKeepAwake(handle !== undefined)

  // This provider lives above every route in App.tsx, so `handleRef`/`listeners`
  // outlive whichever page happens to be mounted. A page unsubscribing (route
  // change, component unmount) only removes its own listener from the shared
  // set below — it must never call `stop()` on the device, or every other page
  // would lose the connection the moment one page navigated away.
  const deliver = useCallback(async (event: CubeEvent) => {
    const { resume } = handleRef.current ?? {}
    if (event.type === 'DISCONNECT') {
      // The device can drop while no page is subscribed to react to it (e.g.
      // the user is on Train, not Live Solve). The shared connection state
      // must reflect that immediately regardless of which page is mounted,
      // otherwise the topnav indicator and every other page keep reporting a
      // connection that no longer exists.
      handleRef.current = undefined
      setHandle(undefined)
      setBatteryLevel(undefined)
      setStatus('Cube disconnected')
      connectedCubeName = undefined
      contactLost = true
    }
    if (event.type === 'BATTERY') setBatteryLevel(event.batteryLevel)
    for (const listener of [...listeners.current]) await listener(event)
    if (event.type === 'DISCONNECT' && resume) comeBack.current(resume)
  }, [])

  /** While a cube is being connected its events wait, so turns made during a gap are added before newer ones. */
  const emit = useCallback((event: CubeEvent) => {
    if (!held.current) return deliver(event)
    held.current.push(event)
  }, [deliver])

  const subscribe = useCallback((listener: Listener) => {
    listeners.current.add(listener)
    return () => { listeners.current.delete(listener) }
  }, [])

  useCoachSessionWiring(subscribe, handle)

  // Cube state is tracked for the WHOLE application, from app start — not from whenever
  // the solve page happens to mount. Every move reaches the shared trackers regardless of
  // which route is open, so navigating mid-scramble no longer loses the cube.
  useEffect(() => {
    ensureSharedTrackers()
    void ensureSharedScramble()
    const warm = window.setTimeout(warmAnalysis, 1200)
    // registerTrackerBus, not a second subscribe(): the hook registers the same listener,
    // and while both were live every move was delivered to the tracker twice — 58 tracked
    // moves for a 21-move scramble, which could never verify.
    const stopBus = registerTrackerBus(subscribe)
    return () => {
      stopBus()
      window.clearTimeout(warm)
    }
  }, [subscribe])

  const open = useCallback(async (source: CubeInputSource, onStatus: (status: string) => void) => {
    const previous = handleRef.current
    handleRef.current = undefined
    await previous?.stop().catch(() => undefined)
    sharedCoachSession()?.setProvenance(provenanceOfSource(source.id))
    held.current = []
    try {
      const next = await source.start(emit, onStatus)
      handleRef.current = next
      setHandle(next)
      setBatteryLevel(undefined)
      connectedCubeName = next.name || undefined
      setStatus(`${next.name}, ${next.protocol}`)
      const lost = await catchUp(next, held.current).catch(() => false)
      if (lost) setStatus(SOLVE_LOST)
      while (held.current.length) await deliver(held.current.shift()!)
      return next
    } finally {
      held.current = null
    }
  }, [deliver, emit])

  const lookFor = useCallback(async (source: CubeInputSource, message: string, firstWait: number) => {
    const mine = ++search.current
    const over = () => mine !== search.current
    setSearching(true)
    setStatus(message)
    const until = Date.now() + SEARCH_MS
    for (let wait = firstWait; Date.now() < until; wait = Math.min(LONGEST_WAIT_MS, Math.max(400, wait * 2))) {
      await pause(wait)
      await inSight()
      if (over()) return
      const found = await open(source, () => undefined).catch(() => undefined)
      if (over()) return
      if (found) return setSearching(false)
      setStatus(message)
    }
    setSearching(false)
    setStatus(GAVE_UP)
  }, [open])

  comeBack.current = (source) => {
    drops.current = recordDrop(drops.current, Date.now())
    const { retry, status: message } = reconnectDecision(drops.current, true)
    if (retry) void lookFor(source, message, reconnectDelayMs(drops.current))
    else setStatus(message)
  }

  useEffect(() => {
    let gone = false
    void lastCubeSource().then((source) => {
      if (source && !gone && !handleRef.current) void lookFor(source, LOOKING, 0)
    }).catch(() => undefined)
    return () => { gone = true; search.current += 1 }
  }, [lookFor])

  const connect = useCallback(async (source: CubeInputSource) => {
    search.current += 1
    drops.current = []
    setSearching(false)
    setConnecting(true)
    try {
      return await open(source, setStatus)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not connect to a cube')
      throw error
    } finally {
      setConnecting(false)
    }
  }, [open])

  const disconnect = useCallback(async () => {
    search.current += 1
    setSearching(false)
    const previous = handleRef.current
    handleRef.current = undefined
    await previous?.stop().catch(() => undefined)
    setHandle(undefined)
    setBatteryLevel(undefined)
    connectedCubeName = undefined
    contactLost = true
    setStatus('No cube connected')
  }, [])

  const value = useMemo<CubeConnectionValue>(
    () => ({ handle, status, connecting, searching, batteryLevel, connect, disconnect, subscribe, setStatus }),
    [handle, status, connecting, searching, batteryLevel, connect, disconnect, subscribe]
  )

  return <CubeConnectionContext.Provider value={value}>{children}</CubeConnectionContext.Provider>
}

export function useOptionalCubeConnection() {
  return useContext(CubeConnectionContext)
}

export function useCubeConnection() {
  const value = useContext(CubeConnectionContext)
  if (!value) throw new Error('useCubeConnection must be used inside CubeConnectionProvider')
  return value
}

export type CubedexTrackerState = SolveTrackerSnapshot & { lastMove: ResolvedCubeMove | null; handleEvent: (event: CubeEvent) => void; resetToSolved: (targetScramble?: string) => Promise<void> }

// Wires the ported cubedex move/scramble/solve-timing logic (src/device/cubedex/)
// into the shared cube connection: every event this app's device layer already emits
// on `subscribe` is fed through CubedexMoveTracker (pattern tracking)
// and then CubedexSolveTracker (scramble-to-target matching + solved-state timing).
// Tracked cube state must outlive any single page, exactly as the connection does. While
// these refs were per-component, navigating away mid-scramble destroyed the tracker: the
// header kept reporting a live cube while the app had forgotten where that cube was.
let onSharedResolvedMove: ((resolved: ResolvedCubeMove) => void) | null = null
let captureSuspended = false
let connectedCubeName: string | undefined
let movedWhileSuspended = false
let contactLost = false
const cubeMemory = new CubeMemory(() => trackedPattern())

const FEW_TURNS = 3

let proven = false

/** A finished solve, or a cube that came back where it was left, shows that app and cube agree. */
export const cubeAgrees = () => proven

/** Brings the app to where a cube is that comes back after a gap. True when a running solve had to be dropped for it. */
async function catchUp(cube: CubeInputHandle, held: CubeEvent[]): Promise<boolean> {
  const wasLost = contactLost
  contactLost = false
  const where = cube.provenance === 'cube' && cube.capabilities.facelets && cubeMemory.knows(cube.name) ? await whereIs(cube, held) : undefined
  cubeMemory.begin(cube.name)
  proven = where !== undefined
  if (where) return moveAppTo(where)
  if (!wasLost) return false
  const { status } = ensureSharedCapture().snapshot
  await sharedMoveTracker.current?.reset()
  await newSharedScramble()
  return status === 'solving'
}

async function whereIs(cube: CubeInputHandle, held: CubeEvent[]) {
  await cube.requestState().catch(() => undefined)
  for (const until = Date.now() + REPORT_MS; Date.now() < until; await pause(20)) {
    const at = held.findIndex((event) => event.type === 'FACELETS')
    const report = held[at]
    if (report?.type !== 'FACELETS') continue
    return cubeMemory.whereNow(cube.name, report.facelets, held.slice(0, at).flatMap((event) => (event.type === 'MOVE' ? [event.move] : [])))
  }
  return undefined
}

async function moveAppTo(where: KPattern): Promise<boolean> {
  const from = trackedPattern()
  const turns = from ? await turnsBetween(from, where) : undefined
  if (turns && !turns.length) return false
  sharedMoveTracker.current?.adopt(where)
  if (captureSuspended) {
    movedWhileSuspended = true
    return false
  }
  const capture = ensureSharedCapture()
  const { status, scrambleMoves } = capture.snapshot
  if (turns && status === 'scrambling' && scrambleMoves.length && turns.length <= FEW_TURNS) {
    for (const turn of turns) await capture.handleMove(turn, null, performance.now())
    return false
  }
  await newSharedScramble()
  return status === 'solving'
}

export function suspendSolveCapture(suspended: boolean) {
  captureSuspended = suspended
  if (suspended || !movedWhileSuspended) return Promise.resolve()
  movedWhileSuspended = false
  return newSharedScramble().then(() => undefined, () => undefined)
}

/** Creates the shared trackers once, so tracking exists before any page mounts. */
export function ensureSharedTrackers(targetScramble = '') {
  if (!sharedSolveTracker.current) sharedSolveTracker.current = new CubedexSolveTracker(targetScramble)
  if (!sharedMoveTracker.current) {
    // Reads sharedSolveTracker.current on every move rather than closing over it: a new
    // scramble replaces the solve tracker, and a captured reference would keep feeding the
    // discarded one — which is exactly how the capture session stopped receiving moves.
    sharedMoveTracker.current = new CubedexMoveTracker(async (resolved) => {
      await sharedSolveTracker.current?.onResolvedMove(resolved)
      // NOTHING in the move stream moves the capture session out of scrambling. The ported
      // tracker used to have a hands-free accept gesture; wiring it here let the timer start
      // by itself, and it has since been removed from the tracker entirely. The capture
      // session leaves 'scrambling' only when the cube's own state matches the scramble.
      if (captureSuspended) {
        movedWhileSuspended = true
      } else {
        const capture = ensureSharedCapture()
        for (const raw of resolved.rawMoves) {
          await capture.handleMove(raw.move, raw.cubeTimestamp ?? null, raw.localTimestamp ?? raw.timestamp)
        }
      }
      onSharedResolvedMove?.(resolved)
      for (const listener of [...resolvedMoveListeners]) listener(resolved)
    })
    sharedMoveTracker.current.onReset = () => { for (const listener of [...trackerResetListeners]) listener() }
    void sharedMoveTracker.current.reset()
  }
}

const resolvedMoveListeners = new Set<(resolved: ResolvedCubeMove) => void>()
const trackerResetListeners = new Set<() => void>()

/** Every move the shared tracker resolves, whichever page is open. Unlike the hook, any number of listeners can hold this at once. */
export function subscribeResolvedMoves(listener: (resolved: ResolvedCubeMove) => void) {
  resolvedMoveListeners.add(listener)
  return () => { resolvedMoveListeners.delete(listener) }
}

/** Fires when the app's cube is somewhere new without a turn, so anything mirroring it reads `trackedPattern` again. */
export function subscribeTrackerReset(listener: () => void) {
  trackerResetListeners.add(listener)
  return () => { trackerResetListeners.delete(listener) }
}

/** The cube as the app currently believes it to be. */
export function trackedPattern() {
  return sharedMoveTracker.current?.pattern ?? null
}

let trackerBusUnsubscribe: (() => void) | null = null

/**
 * The one door an event takes into the shared tracker — Bluetooth, replay and the keyboard
 * cube all come through here.
 */
export function injectCubeEvent(event: CubeEvent) {
  void cubeMemory.follow(event).catch(() => undefined)
  if (event.type === 'GYRO' && !captureSuspended) ensureSharedCapture().recordGyro(event.quaternion, event.timestamp)
  void sharedMoveTracker.current?.handleEvent(event)
}

/**
 * Subscribes the shared trackers to the connection bus, exactly once at a time.
 *
 * Registering per provider rather than once per process: the guard used to latch onto the
 * first provider forever, so a provider that remounted kept feeding the trackers from a
 * bus nothing emitted on any more, and every move was dropped.
 */
function registerTrackerBus(subscribe: (listener: (event: CubeEvent) => void | Promise<void>) => () => void) {
  trackerBusUnsubscribe?.()
  trackerBusUnsubscribe = subscribe(injectCubeEvent)
  return () => {
    trackerBusUnsubscribe?.()
    trackerBusUnsubscribe = null
  }
}

/**
 * Declares the physical cube solved and restarts tracking from there.
 *
 * This is THE reset. There is no separate device reset: the cube only supplies moves, so
 * asking the hardware to reset changes nothing the app believes. Exposed at module scope
 * so the header control and the cockpit invoke the same behaviour.
 */
export async function resetTrackedCubeToSolved() {
  if (!connectedCubeName) cubeMemory.forget()
  await sharedSolveTracker.current?.resetToSolvedState()
  await sharedMoveTracker.current?.reset()
  // The capture session is app-owned state too. Resetting only the trackers left it
  // holding the moves and status from the abandoned attempt, so the scramble progress and
  // the rendered cube kept describing a cube the app had just declared solved.
  sharedTargetScramble = sharedRawScramble ?? sharedTargetScramble
  await ensureSharedCapture().setScramble(currentTargetScramble())
  for (const listener of scrambleListeners) listener(currentTargetScramble())
}

const sharedMoveTracker: { current: CubedexMoveTracker | null } = { current: null }
const sharedSolveTracker: { current: CubedexSolveTracker | null } = { current: null }
let sharedTargetScramble: string | null = null
let sharedRawScramble: string | null = null

/**
 * The one capture session for the whole application.
 *
 * Cube state must be tracked app-wide, not per page: connect on Settings, turn the cube
 * on Training, finish on Playground — it is the same cube and the same solve throughout.
 * While this lived inside the solve route, anything done on another page was discarded.
 */
export const sharedCapture: { current: CaptureSession | null } = { current: null }
let captureListeners = new Set<(snapshot: CaptureSnapshot) => void>()

export function ensureSharedCapture() {
  if (sharedCapture.current) return sharedCapture.current
  sharedCapture.current = new CaptureSession(
    async (completed) => {
      proven = true
      // The solve is saved while the next scramble is made, so closing the window loses nothing.
      // The scramble does not wait for the CFOP analysis: while it did, the session sat in
      // 'complete' and every turn the solver made in that window was dropped.
      const captured = { ...completed, deviceName: connectedCubeName }
      const coach = sharedCoachSession()
      let captureId: string | undefined
      const rearm = async () => {
        captureId = await coach?.recordCapture(captured).catch((error: unknown) => {
          coach.analysisFailed(undefined, error)
          return undefined
        })
        await newSharedScramble()
      }
      const rearmed = rearm()
      void recordCompletedCapture(captured, rearmed).catch((error: unknown) => {
        if (!coach) throw error
        coach.analysisFailed(captureId, error)
      })
      await rearmed
    },
    (snapshot) => {
      for (const listener of captureListeners) listener(snapshot)
      if (snapshot.status === 'scrambling' && (snapshot.backToSolved || snapshot.recoveryUnreachable)) restartLostScramble()
    }
  )
  return sharedCapture.current
}

let restartingScramble = false

function restartLostScramble() {
  if (restartingScramble || captureSuspended) return
  restartingScramble = true
  void newSharedScramble().catch(() => undefined).finally(() => { restartingScramble = false })
}

export function subscribeCapture(listener: (snapshot: CaptureSnapshot) => void) {
  captureListeners.add(listener)
  return () => { captureListeners.delete(listener) }
}


/** The scramble the app is currently asking the solver to perform. */
export function currentTargetScramble() {
  return sharedTargetScramble ?? ''
}

const scrambleListeners = new Set<(scramble: string) => void>()

export function subscribeScramble(listener: (scramble: string) => void) {
  scrambleListeners.add(listener)
  return () => { scrambleListeners.delete(listener) }
}

/**
 * The pending scramble is application state, not page state. It was generated by the solve
 * route, so loading the app on any other page left the capture session with no scramble to
 * match against — every move then fell outside the state machine and no solve was ever
 * recorded.
 */
let pendingScrambleRequest: Promise<string> | null = null

export async function ensureSharedScramble() {
  if (sharedTargetScramble) return sharedTargetScramble
  // The provider and the solve route both ask for a scramble in the same commit on a cold
  // load. Without sharing the in-flight promise each generated its own, and whichever
  // resolved last silently replaced the scramble the other had already displayed.
  pendingScrambleRequest ??= newSharedScramble().finally(() => { pendingScrambleRequest = null })
  return pendingScrambleRequest
}

/**
 * Aim the whole app at a specific position — used by "retry from this step", where the
 * setup is the original scramble plus everything solved up to that stage.
 */
export async function setSharedScramble(next: string) {
  sharedTargetScramble = next
  sharedRawScramble = next
  ensureSharedTrackers(next)
  sharedSolveTracker.current = new CubedexSolveTracker(next)
  await sharedMoveTracker.current?.reset()
  await ensureSharedCapture().setScramble(next)
  for (const listener of scrambleListeners) listener(next)
  return next
}

export async function newSharedScramble() {
  const next = await generateScramble()
  ensureSharedTrackers(next)
  const pattern = trackedPattern()
  const unsolved = pattern && !(await isSolvedPattern(pattern).catch(() => true))
  const route = unsolved ? await getScrambleToSolution(new Alg(next).invert().toString(), pattern).catch(() => undefined) : undefined
  // Replace, don't ensure: the solve tracker is built once at app start, before the first
  // scramble exists, so it was permanently targeting '' and reported "already solved" for
  // the rest of the session. Every new scramble needs a tracker aimed at it.
  sharedSolveTracker.current = new CubedexSolveTracker(next, route ? pattern : null)
  if (route !== undefined && pattern) {
    await ensureSharedCapture().setScramble(next, { pattern, route })
  } else {
    await sharedMoveTracker.current?.reset()
    await ensureSharedCapture().setScramble(next)
  }
  const shown = route ?? next
  sharedRawScramble = next
  sharedTargetScramble = shown
  for (const listener of scrambleListeners) listener(shown)
  return shown
}

export function useCubedexCubeTracker(targetScramble: string): CubedexTrackerState {
  const cubeLink = useCubeConnection()
  const moveTrackerRef = sharedMoveTracker
  const solveTrackerRef = sharedSolveTracker
  const [snapshot, setSnapshot] = useState<SolveTrackerSnapshot>({
    status: targetScramble ? 'scrambling' : 'ready',
    scrambleRemaining: targetScramble,
        durationMs: null
  })
  const [lastMove, setLastMove] = useState<ResolvedCubeMove | null>(null)

  // Consume the shared trackers; never construct new ones here. Any page that mounts
  // this hook sees the same cube, mid-scramble or mid-solve, because the trackers and
  // the bus subscription both live in the provider.
  useEffect(() => {
    ensureSharedTrackers(targetScramble)
    if (targetScramble && sharedTargetScramble !== targetScramble) {
      sharedTargetScramble = targetScramble
      sharedSolveTracker.current = new CubedexSolveTracker(targetScramble)
      void sharedMoveTracker.current?.reset()
    }
    setSnapshot(sharedSolveTracker.current?.snapshot() ?? { status: 'idle', scrambleRemaining: '', durationMs: null })

    onSharedResolvedMove = (resolved) => {
      setLastMove(resolved)
      setSnapshot(sharedSolveTracker.current?.snapshot() ?? { status: 'idle', scrambleRemaining: '', durationMs: null })
    }
    return () => { onSharedResolvedMove = null }
  }, [targetScramble])

  // NOTE: the subscription itself lives in the provider (see registerTrackerBus), not
  // here. While it was in this hook, tracking only ran when the solve page happened to be
  // mounted — connect on Settings, replay a capture, and nothing was tracked at all.
  // Deliberately does not return the unregister: the provider owns the bus registration
  // for the whole app. Tearing it down when this hook unmounts would stop tracking the
  // moment the solve page navigated away, which is the bug this file exists to prevent.
  useEffect(() => { registerTrackerBus(cubeLink.subscribe) }, [cubeLink])

  // Replay and simulator sources hand events straight to their caller's own handler and
  // never publish to the provider bus, so a bus-only subscription sees nothing from them.
  // Exposing the handler lets every event path — BLE, replayed session, simulator — reach
  // the tracker through one entry point.
  const handleEvent = useCallback((event: CubeEvent) => {
    void moveTrackerRef.current?.handleEvent(event)
  }, [])


  // Recalibration: the app's own state is the authority (see solveTracker's header), so
  // resetting means re-seeding it at solved, not asking the cube what it looks like.
  // Takes the scramble the cube is about to be turned against, because the capture session
  // has to be re-aimed at it too. Resetting only the display trackers left capture pinned to
  // the page's own pending scramble, so a replayed session recorded against a different
  // scramble never verified and its solve was silently discarded.
  // Returns the promise: a caller that starts feeding moves immediately (replay with no
  // delay) would otherwise deliver its first move into the previous session's state, and
  // the reset would then wipe it — one move short, so the scramble never verified.
  const resetToSolved = useCallback(async (targetScramble?: string) => {
    const tracker = solveTrackerRef.current
    if (!tracker) return
    await tracker.resetToSolvedState()
    await moveTrackerRef.current?.reset()
    await ensureSharedCapture().setScramble(targetScramble ?? currentTargetScramble())
    setSnapshot(tracker.snapshot())
    setLastMove(null)
  }, [])

  return useMemo(() => ({ ...snapshot, lastMove, handleEvent, resetToSolved }), [snapshot, lastMove, handleEvent, resetToSolved])
}
