import { useCallback, useEffect, useRef, useState } from 'react'
import { css } from 'styled-system/css'
import { useScreenCube } from '../../../device/screenCube'
import { useAnyTurn, useFullTurn } from '../../../device/cubeRemote'
import { useCubeInUse } from '../../../device/restingCube'
import { createId } from '../../../domain/ids'
import { generateScramble, isSolvedPattern } from '../../../domain/scramble'
import { repositories } from '../../../storage/database'
import { Button } from '../../ui/Button'
import { Cue } from '../../ui/CubeCue'
import { Cube3D } from '../../solve/Cube3D'
import { useNow } from '../cases/hooks'
import { buildAttempt } from '../lookahead/attempt'
import { Stage, big, clock, row, say, type StageTone } from '../Stage'
import { useGap } from '../remote/useGap'
import { SessionStrip, type RoundResult } from './SessionStrip'

type Phase = 'waiting' | 'memo' | 'turning' | 'solved' | 'failed'
type Times = { memoAt: number; turnAt?: number; endAt?: number }

const OTHER_SIDE = "x2 y'"

const seconds = (ms: number) => (ms / 1000).toFixed(1)

/** Memorise the cube on the screen, close your eyes, solve it with the one in your hands. No typing. */
export function BlindSolve() {
  const [phase, setPhase] = useState<Phase>('waiting')
  const [times, setTimes] = useState<Times>({ memoAt: 0 })
  const [results, setResults] = useState<RoundResult[]>([])
  const [error, setError] = useState('')
  const live = useRef({ phase: 'waiting' as Phase, times: { memoAt: 0 } as Times, scramble: '' })
  const now = useNow(phase === 'memo' || phase === 'turning')

  const go = useCallback((next: Phase, patch: Partial<Times> = {}) => {
    live.current = { ...live.current, phase: next, times: { ...live.current.times, ...patch } }
    setPhase(next)
    setTimes(live.current.times)
  }, [])

  const finish = useCallback((success: boolean) => {
    const { times: { memoAt, turnAt } } = live.current
    const endedAt = performance.now()
    go(success ? 'solved' : 'failed', { endAt: endedAt })
    setResults((existing) => [...existing, { allRight: success, partsRight: success ? 1 : 0, parts: 1, memoMs: (turnAt ?? endedAt) - memoAt }].slice(-100))
    const id = createId()
    void repositories.attempts.put(buildAttempt({
      caseId: 'bld-solve', family: 'bld-memo', protocol: 'memo-recall', generatorId: 'random-state', seed: id, scramble: live.current.scramble, constraintHash: 'bld-solve',
      answer: success ? 'solved' : 'not solved', expectedAnswer: 'solved', success, completeMoveStream: true, note: 'Blind solve, checked by your cube'
    }, { input: 'smart-cube', startedAt: memoAt, answerOpenedAt: turnAt ?? endedAt, endedAt })).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'This attempt could not be saved. Make some space on this device before the next one.'))
  }, [go])

  const screen = useScreenCube(({ pattern }) => {
    if (live.current.phase !== 'memo' && live.current.phase !== 'turning') return
    if (live.current.phase === 'memo') go('turning', { turnAt: performance.now() })
    void isSolvedPattern(pattern).then((solved) => { if (solved && live.current.phase === 'turning') finish(true) }).catch(() => undefined)
  })
  const { put } = screen

  const begin = useCallback(async () => {
    go('waiting', { memoAt: 0, turnAt: undefined, endAt: undefined })
    const scramble = await generateScramble()
    if (!await put(scramble)) return
    live.current.scramble = scramble
    go('memo', { memoAt: performance.now() })
  }, [put, go])
  useEffect(() => { void begin() }, [begin])

  /** What was turned during the gap is missing, so this cube could not come out solved any more. */
  useGap(() => { if (live.current.phase === 'memo' || live.current.phase === 'turning') void begin() })

  useCubeInUse(phase === 'memo' || phase === 'turning')
  useFullTurn(phase === 'turning', () => finish(false))
  useAnyTurn(phase === 'solved' || phase === 'failed', () => void begin())

  const over = phase === 'solved' || phase === 'failed'
  const memoMs = (times.turnAt ?? now) - times.memoAt
  const turnMs = times.turnAt === undefined ? 0 : (times.endAt ?? now) - times.turnAt
  const tone: StageTone = phase === 'solved' ? 'right' : phase === 'failed' ? 'wrong' : phase === 'waiting' ? 'calm' : 'turn'
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '5' })}>
      <SessionStrip results={results} />
      <Stage label="Blind solve" tone={tone}>
        {phase === 'memo' && (
          <>
            <p className={big}>Memorise it.</p>
            <div className={css({ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '4', w: 'full', maxW: '40rem' })}>
              {[['', 'Top, front, right'], [OTHER_SIDE, 'Bottom, back, left']].map(([view, side]) => (
                <figure key={side} className={css({ m: '0', minW: '0' })}>
                  <div className={css({ w: 'full', aspectRatio: '1' })}><Cube3D setupAlg={screen.alg} viewRotation={view} /></div>
                  <figcaption className={css({ fontSize: 'sm', textAlign: 'center' })}>{side}</figcaption>
                </figure>
              ))}
            </div>
            <p className={clock}>{seconds(memoMs)}</p>
            <p className={say}>White on top, green in front. Then close your eyes and solve. Your first turn stops the memo clock.</p>
          </>
        )}
        {phase === 'turning' && (
          <>
            <p className={big}>Eyes closed.</p>
            <p className={clock}>{seconds(turnMs)}</p>
            <p className={say}>The screen turns green when it is solved. To give up, turn any side four times.</p>
          </>
        )}
        {over && (
          <>
            <p className={big} role="status">{phase === 'solved' ? 'Solved blind.' : 'Not solved.'}</p>
            <div className={css({ w: 'full', maxW: '20rem', aspectRatio: '1' })}><Cube3D setupAlg={screen.alg} /></div>
            <p className={css({ fontSize: 'xl', fontWeight: 'bold', fontVariantNumeric: 'tabular-nums' })}>{seconds(memoMs)} s memo, {seconds(turnMs)} s turning</p>
            <div className={row}><Button variant="solid" onClick={() => void begin()}>Next one <Cue /></Button></div>
          </>
        )}
        {error && <p role="alert" className={css({ fontSize: 'sm' })}>{error}</p>}
      </Stage>
    </div>
  )
}
