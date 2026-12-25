import { useCallback, useEffect, useRef, useState } from 'react'
import type { KPuzzle } from 'cubing/kpuzzle'
import { css, cx } from 'styled-system/css'
import type { AlgorithmRecord, TrainerAttempt } from '../../../domain/models'
import { chooseTrainingCase, progressiveHint, updateMastery } from '../../../domain/training'
import { setCriticalActivity } from '../../../pwa/register'
import { caseAttempt } from './attempts'
import { CaseStage } from './CaseStage'
import { GOAL_LABEL, caseDisplay, goalFor } from './caseState'
import { seconds, useKeys, useNow } from './hooks'
import { caseRunning } from './ReviewTable'
import { SessionStrip, type SessionResult } from './SessionStrip'
import { useCaseAttempt, type AttemptState } from './useCaseAttempt'
import { Action, Stat, card, mono } from './ui'
import { caseTitle } from '../../../domain/caseTitle'
import { CaseTag } from '../../ui/CaseTag'
import { SkipHint } from '../../ui/CubeCue'
import { Moves } from '../../ui/Moves'
import { useAnyTurn, useFullTurn } from '../../../device/cubeRemote'
import { Stage, algorithm, big, clock, row, say, type StageTone } from '../Stage'

export type SessionMode = 'Learn' | 'Drill' | 'Review'

type Props = {
  pool: AlgorithmRecord[]
  attempts: TrainerAttempt[]
  mode: SessionMode
  puzzle: KPuzzle | undefined
  rotation: string
  cube: { name: string } | undefined
  onRecord: (attempt: TrainerAttempt, updated: AlgorithmRecord) => Promise<void>
  onEnd: () => void
}

export function CaseSession({ pool, attempts, mode, puzzle, rotation, cube, onRecord, onEnd }: Props) {
  const [results, setResults] = useState<SessionResult[]>([])
  const [error, setError] = useState('')
  const latest = useRef({ pool, attempts, cube, onRecord })
  latest.current = { pool, attempts, cube, onRecord }

  const onDone = useCallback((state: AttemptState, result: Parameters<typeof caseAttempt>[2]) => {
    const attempt = caseAttempt(state.record, mode === 'Learn' ? 'learn' : mode === 'Review' ? 'review' : 'drill', result)
    setResults((current) => [...current, { id: attempt.id, success: result.success, totalMs: attempt.totalMs }])
    latest.current.onRecord(attempt, updateMastery(state.record, result.success, attempt.totalMs)).catch(() => setError('This attempt could not be saved. Local storage is unavailable, so the session keeps running but nothing is stored.'))
  }, [mode])

  const { state, begin, skipSetup, restartSetup, recognize, finish, hint } = useCaseAttempt({ puzzle, rotation, split: true, onDone })
  const [last, setLast] = useState<AttemptState>()

  const next = useCallback(() => {
    const { pool: currentPool, attempts: currentAttempts, cube: currentCube } = latest.current
    const record = chooseTrainingCase(currentPool, currentAttempts)
    if (record) begin(record, { cube: Boolean(currentCube), hintLevel: mode === 'Learn' ? 3 : 0 })
  }, [begin, mode])

  useEffect(() => { next() }, [next])

  useEffect(() => {
    if (state?.phase !== 'done' || state.input !== 'smart-cube' || !state.moves.length) return
    setLast(state)
    next()
  }, [state, next])

  useEffect(() => {
    setCriticalActivity(true)
    return () => setCriticalActivity(false)
  }, [])

  useKeys((key) => {
    if (!state) return
    if (state.phase === 'setup') {
      if (key === 'Space' || key === 'Enter') { skipSetup(); return true }
      if (key === 'r' || key === 'R') { restartSetup(); return true }
      return
    }
    if (state.phase === 'done') {
      if (key === 'Space' || key === 'Enter') { next(); return true }
      return
    }
    if (key === 'h' || key === 'H') { hint(); return true }
    if (key === '2') { finish(false); return true }
    if (state.phase === 'recognize' && (key === 'Space' || key === 'Enter')) { recognize(); return true }
    if (state.phase === 'execute' && (key === 'Space' || key === 'Enter' || key === '1')) { finish(true); return true }
  })

  useAnyTurn(Boolean(cube) && state?.phase === 'done', next)
  useFullTurn(Boolean(cube) && state !== undefined && state.phase !== 'done', () => {
    if (state?.phase === 'setup') next()
    else finish(false)
  }, `${state?.round}-${state?.phase === 'setup'}`)

  if (!state) {
    return <p className={css({ color: 'inkVariant' })}>No case to drill. Go back and widen the selection.</p>
  }

  const { record } = state
  const named = mode !== 'Drill' || state.hintLevel > 0 || state.phase === 'done'

  const tone: StageTone = state.phase === 'done' ? (state.success ? 'right' : 'wrong') : state.phase === 'setup' ? 'calm' : 'turn'
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}>
      <SessionStrip results={results}>
        <span className={css({ fontSize: 'sm', color: 'inkVariant', display: { base: 'none', md: 'inline' } })}>{cube ? `${cube.name} verifies each case` : 'Keyboard timing'}</span>
        <Action compact onClick={onEnd}>End session</Action>
      </SessionStrip>
      {error && <p role="alert" className={css({ color: 'error', fontSize: 'sm' })}>{error}</p>}
      <Stage tone={tone} label="Case" cube={<CaseStage record={record} puzzle={puzzle} rotation={rotation} moves={state.moves} replay={state.phase === 'done' && !state.moves.length} />}>
        {last && state.phase !== 'done' && <LastResult state={last} />}
        {state.phase === 'done'
          ? <Verdict state={state} attempts={attempts} mode={mode} onNext={next} />
          : <Running state={state} puzzle={puzzle} named={named} onRecognize={recognize} onFinish={finish} onHint={hint} onSkipSetup={skipSetup} onRestartSetup={restartSetup} />}
      </Stage>
    </div>
  )
}

function Running({ state, puzzle, named, onRecognize, onFinish, onHint, onSkipSetup, onRestartSetup }: {
  state: AttemptState
  puzzle: KPuzzle | undefined
  named: boolean
  onRecognize: () => void
  onFinish: (success: boolean) => void
  onHint: () => void
  onSkipSetup: () => void
  onRestartSetup: () => void
}) {
  const now = useNow(state.phase === 'execute')
  const { record } = state
  const recognitionMs = state.recognizedAt === undefined ? undefined : state.recognizedAt - state.startedAt
  const cube = state.input === 'smart-cube'

  if (state.phase === 'setup') {
    return <SetupPrompt state={state} puzzle={puzzle} onSkipSetup={onSkipSetup} onRestartSetup={onRestartSetup} />
  }

  const elapsed = state.phase === 'execute' ? now - (state.recognizedAt ?? state.startedAt) : 0
  const goal = GOAL_LABEL[goalFor(record)]
  return (
    <>
      <h2 className={css({ fontSize: 'xl', lineHeight: '1.1', fontWeight: 'bold' })}>{(named && caseTitle(record.name)) || `${record.set} case`}</h2>
      <p aria-label="Timer" className={clock}>{seconds(elapsed)}</p>
      {recognitionMs !== undefined && <p className={css({ fontSize: 'md', fontVariantNumeric: 'tabular-nums' })}>Recognition {seconds(recognitionMs)}</p>}
      {state.hintLevel > 0 && <p aria-label="Hint" className={cx(card, algorithm, css({ px: '4', py: '3' }))}>{progressiveHint(record, state.hintLevel)}</p>}
      <p className={say}>
        {state.phase === 'recognize'
          ? (cube ? 'Look, then turn. The clock starts on your first turn.' : 'Press Space the moment you know the case.')
          : (cube ? `The cube stops the clock at ${goal}.` : 'Press Space when the algorithm is done.')}
      </p>
      <div className={row}>
        {!cube && (state.phase === 'recognize'
          ? <Action primary hotkey="Space" onClick={onRecognize}>Recognised</Action>
          : <Action primary hotkey="Space" onClick={() => onFinish(true)}>Done</Action>)}
        <Action hotkey="2" onClick={() => onFinish(false)}>Missed</Action>
        {state.hintLevel < 3 && <Action hotkey="H" onClick={onHint}>Hint</Action>}
      </div>
      <SkipHint />
    </>
  )
}

function Verdict({ state, attempts, mode, onNext }: { state: AttemptState; attempts: TrainerAttempt[]; mode: SessionMode; onNext: () => void }) {
  const { record } = state
  const totalMs = (state.endedAt ?? state.startedAt) - state.startedAt
  const recognitionMs = state.recognizedAt === undefined ? undefined : state.recognizedAt - state.startedAt
  const executionMs = state.recognizedAt === undefined ? (state.success ? totalMs : undefined) : (state.endedAt ?? state.recognizedAt) - state.recognizedAt
  const stat = caseRunning(attempts, record.id)
  return (
    <>
      <p aria-label="Verdict" className={big}>{state.success ? 'Solved' : 'Missed'}</p>
      <div className={css({ display: 'flex', flexDirection: 'column', gap: '1' })}>
        <h2 className={css({ fontSize: 'xl', fontWeight: 'bold' })}>{caseTitle(record.name) || `${record.set} case`}</h2>
        <p className={algorithm}>{record.algorithm}</p>
      </div>
      <Action primary turn hotkey="Space" onClick={onNext}>Next case</Action>
      <div className={cx(card, css({ p: '4', display: 'grid', gap: '4', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', w: 'full', maxW: '480px' }))}>
        <Stat label="Recognition" value={seconds(recognitionMs)} />
        <Stat label="Execution" value={seconds(executionMs)} />
        <Stat label="Total" value={seconds(totalMs)} tone={state.success && totalMs <= record.targetMs ? 'good' : undefined} />
        <Stat label="Last 5 average" value={seconds(stat.recentMs)} />
        <Stat label="Case best" value={seconds(stat.bestMs)} />
        <Stat label="Case tries" value={String(stat.tries)} />
        {mode === 'Review' && <>
          <Stat label="Success" value={stat.successRate === undefined ? '' : `${Math.round(stat.successRate * 100)}%`} tone={(stat.successRate ?? 0) < 0.8 ? 'bad' : 'good'} />
          <Stat label="Best recognition" value={seconds(stat.recognitionMs)} />
          <Stat label="Best execution" value={seconds(stat.executionMs)} />
        </>}
      </div>
    </>
  )
}

export function SetupPrompt({ state, puzzle, onSkipSetup, onRestartSetup }: { state: AttemptState; puzzle: KPuzzle | undefined; onSkipSetup: () => void; onRestartSetup: () => void }) {
  const cube = state.input === 'smart-cube'
  const route = cube ? state.setupRoute : caseDisplay(puzzle, state.record).setup
  return (
    <>
      <h2 className={css({ fontSize: { base: 'lg', md: 'xl' }, lineHeight: '1.15', fontWeight: 'bold' })}>{cube ? 'Set it up from where your cube is' : 'Turn this onto a solved cube'}</h2>
      <div aria-live="polite" className={css({ minH: '3rem' })}>
        {route === undefined ? <span className={say}>Working out the turns from your cube...</span> : <Moves label="Setup turns" moves={route} done={0} align="flex-start" />}
      </div>
      <p className={cx(say, css({ color: 'inkVariant' }))}>
        {cube ? 'A wrong turn just updates the moves. When it matches, the clock waits for your first turn.' : 'The clock waits until you press Space.'}
      </p>
      <div className={row}>
        <Action primary={!cube} hotkey="Space" onClick={onSkipSetup}>It is set up</Action>
        <Action hotkey="R" onClick={onRestartSetup}>{cube ? 'Re-read my cube' : 'Restart setup'}</Action>
      </div>
      <SkipHint />
    </>
  )
}

function LastResult({ state }: { state: AttemptState }) {
  const recognitionMs = state.recognizedAt === undefined ? undefined : state.recognizedAt - state.startedAt
  const executionMs = state.recognizedAt === undefined || state.endedAt === undefined ? undefined : state.endedAt - state.recognizedAt
  return (
    <p className={cx('light', css({ px: '4', py: '3', w: 'full', borderRadius: 'control', display: 'flex', flexWrap: 'wrap', columnGap: '4', rowGap: '1', alignItems: 'center', fontSize: 'sm', color: 'body', bg: state.success ? 'go' : 'stop' }))}>
      <strong className={css({ fontSize: 'md', fontWeight: 'bold' })}>{state.success ? 'Solved' : 'Missed'}</strong>
      <CaseTag record={state.record} size={36} className={css({ fontWeight: 'semibold' })} />
      <span className={css({ wordSpacing: '0.15em' })}>{state.record.algorithm}</span>
      <span className={cx(mono, css({ ml: 'auto' }))}>{seconds(recognitionMs)} look, {seconds(executionMs)} turn</span>
    </p>
  )
}
