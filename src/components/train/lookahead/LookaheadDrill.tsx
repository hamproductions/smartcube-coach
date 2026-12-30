import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { css } from 'styled-system/css'
import { isLetterKeyOff } from '../../../app/letterKeys'
import { isWindowOpen } from '../../../app/windows'
import type { KPattern } from 'cubing/kpuzzle'
import type { TrainerAttempt } from '../../../domain/models'
import { repositories } from '../../../storage/database'
import { Cube3D } from '../../solve/Cube3D'
import { Button } from '../../ui/Button'
import { Cue, SkipHint } from '../../ui/CubeCue'
import { WayBack } from '../../ui/Moves'
import { useAnyTurn, useCubeOn, useFullTurn } from '../../../device/cubeRemote'
import { trackedPattern } from '../../../device/CubeConnection'
import { patternToPlayerAlg } from '../../../domain/cubedex/scramble'
import { reportedSides, type Side } from '../../../domain/cubeHold'
import { pieceIn } from '../../../domain/pieceSlots'
import { useHoldRotation, usePuzzle } from '../cases/hooks'
import { Stage, big, cubeBox, row, say } from '../Stage'
import type { AnswerInput, AttemptTiming } from './attempt'
import { PaceControl } from './PaceControl'
import { LEAD_MS, PACE_MS, readPace, readRound, writePace, writeRound, type Pace } from './remember'
import { SessionStrip, type SessionResult } from './SessionStrip'
import { useTurnAlong } from './useTurnAlong'

export type Phase = 'ready' | 'lead' | 'playing' | 'cube-turning' | 'answer' | 'verdict'

export type LookaheadRound = {
  seed: string
  moves: string[]
  target: string
  pieces?: string[]
  question: string
  expected: string
  /** The same round when it starts from the cube in the solver's hands instead of a solved one. */
  from?: (start: KPattern) => LookaheadRound
  grade: (answer: string) => boolean
  label: (answer: string) => string
  attempt: (answer: string, success: boolean, timing: AttemptTiming) => TrainerAttempt
}

export type Verdict = { answer: string; success: boolean; ms: number }

export type AnswerProps<R extends LookaheadRound> = { round: R; active: boolean; verdict?: Verdict; onAnswer: (answer: string, input: AnswerInput) => void }

export type StageProps<R extends LookaheadRound> = { round: R; phase: Phase; verdict?: Verdict; size: number }

type DrillProps<R extends LookaheadRound> = {
  trainerId: string
  createRound: (round: number) => R
  renderAnswer: (props: AnswerProps<R>) => ReactNode
  renderStage?: (props: StageProps<R>) => ReactNode
}

const DIAGRAM = 300

/** The cube in the solver's hands, or undefined when it cannot be drawn. */
function cubeAsAlg() {
  const pattern = trackedPattern()
  if (!pattern) return undefined
  try { return patternToPlayerAlg(pattern) } catch { return undefined }
}

export function LookaheadDrill<R extends LookaheadRound>({ trainerId, createRound, renderAnswer, renderStage }: DrillProps<R>) {
  const [roundNumber, setRoundNumber] = useState(() => readRound(trainerId))
  const made = useMemo(() => createRound(roundNumber), [createRound, roundNumber])
  const [fromCube, setFromCube] = useState<{ made: R; round: R; startAlg: string; pieces?: string[] }>()
  const own = fromCube?.made === made ? fromCube : undefined
  const round = own?.round ?? made
  const paced = round.moves.length > 0
  const [phase, setPhase] = useState<Phase>(paced ? 'ready' : 'answer')
  const [pace, setPace] = useState<Pace>(readPace)
  const [played, setPlayed] = useState(0)
  const [replayed, setReplayed] = useState<number | null>(null)
  const [verdict, setVerdict] = useState<Verdict>()
  const [results, setResults] = useState<SessionResult[]>([])
  const [saveError, setSaveError] = useState('')
  const startedAt = useRef(performance.now())
  const answerOpenedAt = useRef(performance.now())
  const nextButton = useRef<HTMLButtonElement | null>(null)
  const total = round.moves.length
  const cube = useCubeOn()
  const onCube = cube && paced
  const rotation = useHoldRotation()
  const puzzle = usePuzzle()
  const sides = useMemo(() => reportedSides(rotation), [rotation])
  const reported = (text: string) => text.replace(/[URFDLB]/g, (side) => sides[side as Side])
  const along = useTurnAlong(puzzle, rotation, useCallback(() => {
    answerOpenedAt.current = performance.now()
    setPhase('answer')
  }, []))
  const { begin: turnAlong, stop: stopTurning } = along

  const start = useCallback(() => {
    setVerdict(undefined)
    setReplayed(null)
    setSaveError('')
    if (onCube) {
      startedAt.current = performance.now()
      setPhase('cube-turning')
      return
    }
    if (paced) {
      setPlayed(0)
      setPhase('lead')
      return
    }
    startedAt.current = performance.now()
    answerOpenedAt.current = startedAt.current
    setPhase('answer')
  }, [paced, onCube])

  useEffect(() => { if (onCube && phase === 'ready') start() }, [onCube, phase, start])
  useEffect(() => {
    if (cube || phase !== 'cube-turning') return
    setFromCube(undefined)
    setPhase('ready')
  }, [cube, phase])
  useEffect(() => {
    if (phase !== 'cube-turning') return
    const start = turnAlong(made.moves)
    const startAlg = cubeAsAlg()
    setFromCube(start && startAlg !== undefined ? { made, startAlg, round: (made.from?.(start) ?? made) as R, pieces: made.pieces?.map((slot) => pieceIn(start, slot)) } : undefined)
    return stopTurning
  }, [phase, made, turnAlong, stopTurning])

  const next = useCallback(() => {
    setRoundNumber((value) => value + 1)
    start()
  }, [start])

  const replay = useCallback(() => setReplayed(0), [])

  useAnyTurn(cube && phase === 'verdict', next)
  useFullTurn(cube && phase === 'cube-turning', next, roundNumber)

  const answer = useCallback((value: string, input: AnswerInput) => {
    if (phase !== 'answer') return
    const endedAt = performance.now()
    const success = round.grade(value)
    const ms = endedAt - answerOpenedAt.current
    const attempt = round.attempt(value, success, { input, startedAt: startedAt.current, answerOpenedAt: answerOpenedAt.current, endedAt })
    setVerdict({ answer: value, success, ms })
    setResults((current) => [...current, { success, ms }])
    setReplayed(paced ? 0 : null)
    setPhase('verdict')
    writeRound(trainerId, roundNumber + 1)
    repositories.attempts.put(attempt).catch((error: unknown) => setSaveError(error instanceof Error ? error.message : String(error)))
  }, [phase, round, paced, trainerId, roundNumber])

  useEffect(() => {
    if (phase === 'lead') {
      const timer = setTimeout(() => {
        startedAt.current = performance.now()
        setPlayed(1)
        setPhase('playing')
      }, LEAD_MS[pace])
      return () => clearTimeout(timer)
    }
    if (phase === 'playing') {
      const timer = setTimeout(() => {
        if (played < total) {
          setPlayed(played + 1)
          return
        }
        answerOpenedAt.current = performance.now()
        setPhase('answer')
      }, PACE_MS[pace])
      return () => clearTimeout(timer)
    }
    if (phase === 'verdict' && replayed !== null && replayed < total) {
      const timer = setTimeout(() => setReplayed(replayed + 1), replayed === 0 ? 600 : PACE_MS[pace])
      return () => clearTimeout(timer)
    }
  }, [phase, played, replayed, pace, total])

  useEffect(() => {
    if (phase === 'verdict') nextButton.current?.focus({ preventScroll: true })
  }, [phase])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey || isLetterKeyOff(event) || isWindowOpen()) return
      if (event.target instanceof Element && event.target.closest('input, textarea, select, button, a, [contenteditable="true"]')) return
      if (event.key === ' ' || event.key === 'Enter') {
        if (phase === 'ready') start()
        else if (phase === 'verdict') next()
        else return
        event.preventDefault()
        return
      }
      if ((event.key === 'r' || event.key === 'R') && phase === 'verdict' && paced) {
        event.preventDefault()
        replay()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, paced, start, next, replay])

  const changePace = (value: Pace) => {
    setPace(value)
    writePace(value)
  }

  const turned = along.state?.done ?? 0
  const shown = phase === 'playing' ? played : phase === 'answer' ? total : phase === 'verdict' ? (replayed ?? total) : 0
  const setupAlg = [own?.startAlg, reported(round.moves.slice(0, shown).join(' '))].filter(Boolean).join(' ')
  const pieces = own?.pieces ?? round.pieces
  const replaying = phase === 'verdict' && replayed !== null && replayed < total
  const highlight = phase === 'playing' ? played - 1 : replaying ? (replayed ?? 0) - 1 : -1
  const hidden = phase === 'answer' || (phase === 'cube-turning' && turned > 0)

  const status = {
    ready: 'Start position',
    lead: 'Get ready',
    playing: `Move ${played} of ${total}`,
    answer: `${total} moves played`,
    'cube-turning': `Turn ${Math.min(turned + 1, total)} of ${total}`,
    verdict: replaying ? `Replay ${replayed} of ${total}` : 'Final position'
  }[phase]
  const tone = phase === 'verdict' && verdict ? (verdict.success ? 'right' : 'wrong') : phase === 'answer' ? 'turn' : 'calm'

  const picture = renderStage ? renderStage({ round, phase, verdict, size: DIAGRAM }) : (
    <div className={cubeBox}>
      {hidden
        ? (
            <div className={css({ w: 'full', h: 'full', display: 'grid', placeItems: 'center', bg: 'body', color: 'onBody', borderRadius: 'card', textAlign: 'center', p: '5' })}>
              {phase === 'cube-turning'
                ? <span data-testid="lookahead-next-turn" className={css({ fontSize: { base: '88px', md: '150px' }, lineHeight: '1', fontWeight: 'heavy' })}>{round.moves[turned] ?? ''}</span>
                : <span className={css({ fontSize: 'md', fontWeight: 'medium', color: 'onBodyDim' })}>Cube hidden</span>}
            </div>
          )
        : <Cube3D setupAlg={setupAlg} viewRotation={rotation} highlight={pieces?.map(reported)} />}
    </div>
  )

  return (
    <div className={css({ display: 'grid', gap: '5' })}>
      <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '4' })}>
        <SessionStrip results={results} />
        {paced && !onCube ? <PaceControl pace={pace} onChange={changePace} /> : null}
      </div>

      <Stage label="Attempt" tone={tone} cube={picture}>
        <div className={css({ display: 'grid', gap: '1' })}>
          <span className={css({ fontSize: 'sm', fontWeight: 'medium', color: 'inkVariant' })}>{paced ? 'Track' : 'Corner'}</span>
          <strong data-testid="lookahead-target" className={css({ fontSize: { base: 'lg', md: 'xl' }, lineHeight: '1.1', fontWeight: 'bold' })}>{round.target}</strong>
        </div>

        {phase === 'ready' ? (
          <>
            <p className={say}>Find it on the cube. The moves play once, then the cube hides.</p>
            <Button variant="solid" onClick={start}>Start <Cue hotkey="Space" /></Button>
          </>
        ) : null}

        {phase === 'cube-turning' ? (
          <>
            <p className={big}>{turned ? 'Keep your eyes on it.' : 'Find it, then turn.'}</p>
            <p className={say}>{turned ? 'Keep track of the piece while you turn.' : 'This is your cube, the way you normally hold it. Look at the lit spot. The cube does not have to be solved.'}</p>
            {along.state?.back.length ? <div role="status"><WayBack back={along.state.back} lost="" /></div> : null}
          </>
        ) : null}

        {phase === 'lead' || phase === 'playing' ? <p className={big}>Watch the {round.target}.</p> : null}

        {phase === 'answer' ? <h2 data-testid="lookahead-question" className={big}>{round.question}</h2> : null}

        {phase === 'verdict' && verdict ? (
          <>
            <div className={css({ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: '4', rowGap: '1' })}>
              <h2 data-testid="lookahead-verdict" className={big}>{verdict.success ? 'Right' : 'Wrong'}</h2>
              <span className={css({ fontSize: 'md', fontVariantNumeric: 'tabular-nums' })}>{(verdict.ms / 1000).toFixed(2)} s</span>
            </div>
            <p className={say}>
              Answer <strong>{round.label(round.expected)}</strong>
              {verdict.success ? null : <>, you picked <strong>{round.label(verdict.answer)}</strong></>}
            </p>
            <div className={row}>
              <Button ref={nextButton} variant="solid" onClick={next}>Next <Cue hotkey="Space" /></Button>
              {paced ? <Button onClick={replay}>Replay{cube ? null : <> <Cue hotkey="R" /></>}</Button> : null}
            </div>
            {saveError ? <p role="alert" className={css({ fontSize: 'sm' })}>This attempt could not be saved. Try again. Details: {saveError}</p> : null}
          </>
        ) : null}

        {paced && phase !== 'ready' ? (
          <div className={css({ display: 'grid', gap: '2' })}>
            <span aria-live="polite" className={css({ fontSize: 'sm', color: 'inkVariant', fontVariantNumeric: 'tabular-nums' })}>{status}</span>
            <ol aria-label="Moves" className={css({ display: 'flex', flexWrap: 'wrap', gap: '3px', listStyle: 'none', p: '4px', m: '0', bg: 'body', borderRadius: 'control' })}>
              {round.moves.map((move, index) => {
                const visible = phase === 'verdict' || (phase === 'playing' && index < played) || (phase === 'cube-turning' && index <= turned)
                const lit = index === highlight || (phase === 'cube-turning' && index === turned)
                return (
                  <li key={index} className={css({ minW: '10', h: '10', px: '2', display: 'grid', placeItems: 'center', borderRadius: '7px', fontSize: 'md', fontWeight: 'bold', bg: 'key', color: 'onBody' }, lit && { bg: 'cube.d', color: 'body' })}>{visible ? move : ''}</li>
                )
              })}
            </ol>
          </div>
        ) : null}

        {phase === 'answer' || phase === 'verdict' ? (
          <div className={phase === 'verdict' ? css({ display: { base: 'none', lg: verdict?.success ? 'none' : 'block' } }) : undefined}>
            {renderAnswer({ round, active: phase === 'answer', verdict: phase === 'verdict' ? verdict : undefined, onAnswer: answer })}
          </div>
        ) : null}
        {phase === 'cube-turning' ? <SkipHint /> : null}
      </Stage>
    </div>
  )
}
