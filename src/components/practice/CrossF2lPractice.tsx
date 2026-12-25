import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { clearPlanHandoff, readPlanHandoff } from '../../coaching/handoff'
import { Button } from '../ui/Button'
import { Cube3D } from '../solve/Cube3D'
import { defaultScheme, schemeFor, type ColorScheme } from '../ui/LastLayerDiagram'
import { useCubeConnection, injectCubeEvent, subscribeResolvedMoves, subscribeTrackerReset, trackedPattern, resetTrackedCubeToSolved } from '../../device/CubeConnection'
import { viewRotationForHold } from '../../domain/cubeHold'
import { patternToPlayerAlg } from '../../domain/cubedex/scramble'
import {
  bestCross,
  canArm,
  faces,
  goalLabel,
  goalReached,
  initialPracticeState,
  practiceReducer,
  type Face,
  type PracticeAttempt,
  type PracticeGoal,
  type PracticeMove
} from '../../domain/crossF2lPractice'
import { createId } from '../../domain/ids'
import { defaultPreferences, readPreferences } from '../../storage/preferences'
import { clearAttempts, patchAttempt, readAttempts, readGoal, saveAttempt, writeGoal } from '../../storage/practiceAttempts'
import { bluetoothSource } from '../../device/sources'
import { useRoutedScramble } from '../train/useRoutedScramble'
import { Stage, clock, cubeBox, row, say } from '../train/Stage'
import { useFullTurn } from '../../device/cubeRemote'
import { SkipHint } from '../ui/CubeCue'
import { Moves } from '../ui/Moves'
import { card } from '../ui/Page'

const DASH = '–'
const seconds = (ms: number) => (ms / 1000).toFixed(2)
const colourName = (colour: string) => colour[0].toUpperCase() + colour.slice(1)

const keyboardMoves: Record<string, string> = { u: 'U', r: 'R', f: 'F', d: 'D', l: 'L', b: 'B' }

const label = css({ fontSize: 'sm', color: 'inkVariant' })
const chip = css({
  minH: '44px', px: '4', borderRadius: '9px', bg: 'key', color: 'onBodyDim', cursor: 'pointer',
  fontSize: 'sm', fontWeight: 'semibold', whiteSpace: 'nowrap', flexShrink: '0', _hover: { color: 'onBody' },
  _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' },
  '&[aria-pressed=true]': { bg: 'face', color: 'onFace' }
})

export function CrossF2lPractice() {
  const cube = useCubeConnection()
  const [goal, setGoal] = useState<PracticeGoal>(() => ({ pairs: readPlanHandoff('cross-goal')?.pairs ?? 1, face: 'any' }))
  useEffect(() => {
    if (readPlanHandoff('cross-goal')) clearPlanHandoff()
  }, [])
  const goalRef = useRef(goal)
  goalRef.current = goal

  const [state, dispatch] = useReducer(practiceReducer, initialPracticeState)
  const stateRef = useRef(state)
  stateRef.current = state

  const { scramble, generate, follow } = useRoutedScramble()
  const followRef = useRef(follow)
  followRef.current = follow

  const [attempts, setAttempts] = useState<PracticeAttempt[]>([])
  const [scheme, setScheme] = useState<ColorScheme>(defaultScheme)
  const [viewRotation, setViewRotation] = useState('')
  const [displayAlg, setDisplayAlg] = useState('')
  const [keyboardCube, setKeyboardCube] = useState(false)
  const [notice, setNotice] = useState<string>()
  const [now, setNow] = useState(() => Date.now())
  const [lastId, setLastId] = useState<string>()
  const startPattern = useRef<ReturnType<typeof trackedPattern>>(null)

  useEffect(() => {
    void readAttempts().then(setAttempts).catch(() => undefined)
    void readGoal().then((stored) => { if (stored) setGoal(stored) }).catch(() => undefined)
    void readPreferences().then((prefs) => {
      setScheme(schemeFor(prefs.diagramTopColor, prefs.diagramFrontColor) ?? defaultScheme)
      setViewRotation(viewRotationForHold(prefs.diagramTopColor, prefs.diagramFrontColor))
    }).catch(() => {
      setViewRotation(viewRotationForHold(defaultPreferences.diagramTopColor, defaultPreferences.diagramFrontColor))
    })
    void generate()
  }, [generate])

  const chooseGoal = useCallback((next: PracticeGoal) => {
    setGoal(next)
    void writeGoal(next).catch(() => undefined)
    dispatch({ type: 'unready' })
  }, [])

  const arm = useCallback(() => {
    const pattern = trackedPattern()
    const current = stateRef.current
    if (!pattern) { setNotice('The cube is not being tracked yet. Connect it or turn on the keyboard cube.'); return }
    if (current.phase !== 'scrambling') return
    const met = goalReached(pattern, goalRef.current)
    if (!canArm({ ...current, scrambleTurns: Math.max(1, current.scrambleTurns) }, met !== undefined)) {
      setNotice(`That is already ${goalLabel(goalRef.current.pairs).toLowerCase()} on ${met?.face}. Turn the scramble first.`)
      return
    }
    setNotice(undefined)
    startPattern.current = pattern
    dispatch({ type: 'ready', wall: Date.now(), alreadyMet: false })
  }, [])
  const armRef = useRef(arm)
  armRef.current = arm

  useEffect(() => {
    const seed = () => {
      const pattern = trackedPattern()
      try { setDisplayAlg(pattern ? patternToPlayerAlg(pattern) : '') } catch { setDisplayAlg('') }
    }
    seed()
    const offReset = subscribeTrackerReset(() => { setDisplayAlg(''); dispatch({ type: 'restart' }); void generate() })
    const offMoves = subscribeResolvedMoves((resolved) => {
      const last = resolved.rawMoves[resolved.rawMoves.length - 1]
      const move: PracticeMove = { move: resolved.move, cube: last?.cubeTimestamp ?? null, wall: Date.now() }
      const live = stateRef.current.phase === 'ready' || stateRef.current.phase === 'solving'
      const reached = live ? goalReached(resolved.pattern, goalRef.current) : undefined
      setNotice(undefined)
      setDisplayAlg((alg) => [alg, ...resolved.rawMoves.map((raw) => raw.move)].filter(Boolean).join(' '))
      dispatch({ type: 'move', move, goal: goalRef.current, reached })
      if (stateRef.current.phase === 'scrambling' || stateRef.current.phase === 'done') {
        const followed = followRef.current(resolved.pattern)
        if (followed?.complete && followed.moves.length > 0) queueMicrotask(() => armRef.current())
        else if (followed?.offTrack && followed.done === 0) void generate()
      }
    })
    return () => { offReset(); offMoves() }
  }, [generate])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null
      if (target && (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(target.tagName) || target.isContentEditable)) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if ((event.code === 'Space' || event.key === 'Enter') && stateRef.current.phase === 'scrambling') {
        event.preventDefault()
        void generate()
        return
      }
      if (!keyboardCube) return
      const face = keyboardMoves[event.key.toLowerCase()]
      if (!face) return
      event.preventDefault()
      const prime = event.shiftKey
      const stamp = Date.now()
      injectCubeEvent({
        type: 'MOVE',
        move: prime ? `${face}'` : face,
        face: 'URFDLB'.indexOf(face),
        direction: prime ? -1 : 1,
        timestamp: stamp,
        cubeTimestamp: null,
        localTimestamp: stamp
      })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [generate, keyboardCube])

  useEffect(() => {
    if (state.phase !== 'solving' && state.phase !== 'ready') return
    let frame = 0
    const step = () => { setNow(Date.now()); frame = requestAnimationFrame(step) }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [state.phase])

  const savedFor = useRef<unknown>(undefined)
  useEffect(() => {
    if (state.phase !== 'done' || !state.result || savedFor.current === state.result) return
    savedFor.current = state.result
    const attempt: PracticeAttempt = { ...state.result, id: createId(), at: Date.now() }
    setLastId(attempt.id)
    setAttempts((existing) => [...existing, attempt].slice(-300))
    void saveAttempt(attempt).catch(() => undefined)
    void generate()
    const from = startPattern.current
    if (!from) return
    void bestCross(from)
      .then((best) => {
        if (!best) return
        setAttempts((existing) => existing.map((entry) => (entry.id === attempt.id ? { ...entry, bestCross: best } : entry)))
        return patchAttempt(attempt.id, { bestCross: best })
      })
      .catch(() => undefined)
  }, [state.phase, state.result, generate])

  useEffect(() => {
    if (state.phase === 'done' && displayAlg.split(' ').length > 120) {
      const pattern = trackedPattern()
      try { if (pattern) setDisplayAlg(patternToPlayerAlg(pattern)) } catch { return }
    }
  }, [state.phase, displayAlg])

  const scoped = useMemo(() => attempts.filter((attempt) => attempt.pairs === goal.pairs), [attempts, goal.pairs])
  const lastResult = state.phase === 'done' && state.result
    ? { ...state.result, bestCross: attempts.find((attempt) => attempt.id === lastId)?.bestCross }
    : state.phase === 'scrambling' ? attempts.find((attempt) => attempt.id === lastId) : undefined
  const stats = useMemo(() => {
    const times = scoped.map((attempt) => attempt.durationMs)
    const lastFive = times.slice(-5)
    return {
      best: times.length ? Math.min(...times) : undefined,
      mean5: lastFive.length === 5 ? lastFive.reduce((total, value) => total + value, 0) / 5 : undefined,
      turns: scoped.length ? scoped.reduce((total, attempt) => total + attempt.turns, 0) / scoped.length : undefined
    }
  }, [scoped])

  const firstMove = state.solveMoves[0]
  const elapsedMs = state.phase === 'solving' && firstMove ? Math.max(0, now - firstMove.wall)
    : state.phase === 'done' && state.result ? state.result.durationMs
      : 0
  const inspectionMs = state.phase === 'ready' && state.readyAt !== undefined ? Math.max(0, now - state.readyAt) : 0
  const connected = cube.handle !== undefined
  const tracking = connected || keyboardCube

  const status = state.phase === 'ready' ? 'Scrambled. The clock starts on your first turn.'
    : state.phase === 'solving' ? `Solving to ${goalLabel(goal.pairs).toLowerCase()}. The clock stops by itself.`
      : state.phase === 'done' ? 'Done. Turn the next scramble when you are ready.'
        : scramble?.offTrack ? 'Off the scramble. Undo the last turn, or get a new scramble from where your cube is.'
          : 'Turn this scramble on your cube.'

  const live = state.phase === 'ready' || state.phase === 'solving'
  useFullTurn(connected, () => { dispatch({ type: 'unready' }); void generate() }, live ? 'solve' : 'scramble')
  const lost = Boolean(scramble?.offTrack) && !live
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '5' })}>
      <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4' })}>
        <div role="group" aria-label="Goal" className={css({ display: 'flex', overflowX: 'auto', gap: '3px', p: '4px', bg: 'body', borderRadius: 'sticker', maxW: 'full' })}>
          {[0, 1, 2, 3, 4].map((pairs) => (
            <button key={pairs} type="button" className={chip} aria-pressed={goal.pairs === pairs} onClick={() => chooseGoal({ ...goal, pairs })}>{goalLabel(pairs)}</button>
          ))}
        </div>
        <label className={css({ display: 'flex', alignItems: 'center', gap: '2', fontSize: 'sm', fontWeight: 'medium' })}>
          Cross colour
          <select
            aria-label="Cross colour"
            value={goal.face}
            onChange={(event) => chooseGoal({ ...goal, face: event.target.value as Face | 'any' })}
            className={css({ minH: '48px', px: '3', borderRadius: 'control', bg: 'container', color: 'ink', fontSize: 'sm', _focusVisible: { outline: '3px solid', outlineColor: 'ink' } })}
          >
            <option value="any">Any colour</option>
            {faces.map((face: Face) => <option key={face} value={face}>{colourName(scheme[face])}</option>)}
          </select>
        </label>
      </div>

      <Stage label="Attempt" tone={live ? 'turn' : 'calm'} cube={<div className={cubeBox}><Cube3D gyro viewRotation={viewRotation} setupAlg={displayAlg} /></div>}>
        <div className={css({ minH: '3rem' })}>
          {scramble
            ? <Moves label="Scramble moves" moves={scramble.moves} done={scramble.done} offTrack={lost} faded={live} align="flex-start" size={{ base: '22px', md: '34px' }} />
            : <span className={say}>Working out a scramble from where your cube is.</span>}
        </div>
        <p role="status" className={lost ? css({ fontSize: { base: 'md', md: 'lg' }, fontWeight: 'semibold' }) : say}>{notice ?? status}</p>
        <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: '5' })}>
          <strong data-testid="practice-clock" className={clock}>{seconds(elapsedMs)}</strong>
          {state.phase === 'ready' && <span className={css({ fontSize: 'lg', fontWeight: 'medium', fontVariantNumeric: 'tabular-nums' })}>Inspecting {Math.floor(inspectionMs / 1000)}s</span>}
        </div>
        <div className={row}>
          {!connected && <Button variant="solid" onClick={() => { void cube.connect(bluetoothSource({ requestInitialState: true })).catch((error: unknown) => cube.setStatus(error instanceof Error ? error.message : 'Could not connect to a cube')) }}>Connect cube</Button>}
          {!connected && <Button aria-pressed={keyboardCube} onClick={() => setKeyboardCube((value) => !value)}>{keyboardCube ? 'Keyboard cube on' : 'Keyboard cube'}</Button>}
          {!live && <Button onClick={() => { dispatch({ type: 'unready' }); void generate() }}>New scramble</Button>}
          {state.phase === 'ready' && <Button onClick={() => dispatch({ type: 'unready' })}>Back to scrambling</Button>}
          {state.phase === 'solving' && <Button onClick={() => dispatch({ type: 'unready' })}>Abort</Button>}
        </div>
        <SkipHint />
        {!connected && <p className={css({ fontSize: 'sm', color: 'inkVariant' })}>{tracking ? 'Keyboard cube on: u r f d l b turn a face, Shift for counter-clockwise.' : 'Connect your smart cube, or use the keyboard cube.'}</p>}
      </Stage>

      <div className={css({ display: 'grid', gap: '5', gridTemplateColumns: { base: 'minmax(0, 1fr)', xl: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' })}>
        {lastResult && (
          <section aria-label="Last attempt" className={cx(card, css({ p: { base: '4', md: '6' }, display: 'flex', flexDirection: 'column', gap: '5' }))}>
            <h2 className={css({ fontSize: 'lg', fontWeight: 'bold' })}>{goalLabel(lastResult.pairs)} on {colourName(scheme[lastResult.face])}</h2>
            <div className={css({ display: 'flex', flexWrap: 'wrap', columnGap: '8', rowGap: '4' })}>
              <Metric title="Time" value={seconds(lastResult.durationMs)} />
              <Metric title="Turns" value={String(lastResult.turns)} />
              <Metric title="TPS" value={lastResult.durationMs > 0 ? (lastResult.turns / (lastResult.durationMs / 1000)).toFixed(2) : DASH} />
              <Metric title="Inspection" value={lastResult.recognitionMs === null ? DASH : `${seconds(lastResult.recognitionMs)}s`} />
              <Metric title="Pairs" value={lastResult.slots.length ? lastResult.slots.join(' ') : DASH} />
              <Metric
                title="Shortest cross"
                value={lastResult.bestCross ? `${lastResult.bestCross.turns} turn${lastResult.bestCross.turns === 1 ? '' : 's'}` : DASH}
                note={lastResult.bestCross ? `on ${colourName(scheme[lastResult.bestCross.face])}` : undefined}
              />
            </div>
            <p aria-label="Your moves" className={css({ fontSize: 'md', wordSpacing: '0.15em', color: 'inkVariant', overflowWrap: 'anywhere' })}>{lastResult.moves.join(' ')}</p>
          </section>
        )}

        <section aria-label="Session" className={cx(card, css({ p: { base: '4', md: '6' }, display: 'flex', flexDirection: 'column', gap: '4' }))}>
          <div className={css({ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' })}>
            <h2 className={css({ fontSize: 'lg', fontWeight: 'bold' })}>{goalLabel(goal.pairs)}, {scoped.length} attempt{scoped.length === 1 ? '' : 's'}</h2>
            {attempts.length > 0 && <button type="button" className={css({ display: 'inline-flex', alignItems: 'center', minH: '44px', fontSize: 'xs', color: 'inkVariant', cursor: 'pointer', _hover: { color: 'ink' } })} onClick={() => { setAttempts([]); void clearAttempts().catch(() => undefined) }}>Clear history</button>}
          </div>
          <div className={css({ display: 'flex', gap: '6' })}>
            <Metric title="Best" value={stats.best === undefined ? DASH : seconds(stats.best)} />
            <Metric title="Mean of 5" value={stats.mean5 === undefined ? DASH : seconds(stats.mean5)} />
            <Metric title="Avg turns" value={stats.turns === undefined ? DASH : stats.turns.toFixed(1)} />
          </div>
          <table className={css({ width: 'full', fontFamily: 'mono', fontSize: 'sm', borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums' })}>
            <thead>
              <tr className={css({ color: 'inkVariant', textAlign: 'left', fontFamily: 'sans', fontSize: 'xs' })}>
                <th className={css({ py: '2', fontWeight: 'normal' })}>#</th>
                <th className={css({ fontWeight: 'normal' })}>Time</th>
                <th className={css({ fontWeight: 'normal' })}>Turns</th>
                <th className={css({ fontWeight: 'normal' })}>Colour</th>
                <th className={css({ fontWeight: 'normal' })}>Best cross</th>
              </tr>
            </thead>
            <tbody>
              {scoped.slice(-12).reverse().map((attempt, index) => (
                <tr key={attempt.id} className={css({ borderTopWidth: '1px', borderColor: 'floating' })}>
                  <td className={css({ py: '2', color: 'inkVariant' })}>{scoped.length - index}</td>
                  <td>{seconds(attempt.durationMs)}</td>
                  <td>{attempt.turns}</td>
                  <td className={css({ fontFamily: 'sans' })}>{colourName(scheme[attempt.face])}</td>
                  <td>{attempt.bestCross ? attempt.bestCross.turns : DASH}</td>
                </tr>
              ))}
              {scoped.length === 0 && (
                <tr><td colSpan={5} className={css({ py: '4', fontFamily: 'sans', color: 'inkVariant' })}>No attempts at this goal yet. Turn the scramble to start one.</td></tr>
              )}
            </tbody>
          </table>
          <p className={css({ fontSize: 'xs', color: 'inkVariant' })}>
            If the 3D cube stops matching yours, solve it and{' '}
            <button type="button" className={css({ display: 'inline-flex', alignItems: 'center', minH: '44px', textDecoration: 'underline', color: 'ink', cursor: 'pointer' })} onClick={() => { void resetTrackedCubeToSolved() }}>reset tracking</button>.
          </p>
        </section>
      </div>
    </div>
  )
}

function Metric({ title, value, note }: { title: string; value: string; note?: string }) {
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '1' })}>
      <span className={label}>{title}</span>
      <strong className={css({ fontSize: 'xl', fontWeight: 'bold', lineHeight: '1.1', fontVariantNumeric: 'tabular-nums' })}>{value}</strong>
      {note ? <small className={css({ fontSize: 'xs', color: 'inkVariant' })}>{note}</small> : null}
    </div>
  )
}
