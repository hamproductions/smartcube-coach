import { useCallback, useEffect, useRef, useState } from 'react'
import { css } from 'styled-system/css'
import { subscribeResolvedMoves } from '../../../device/CubeConnection'
import { useAnyTurn, useFullTurn } from '../../../device/cubeRemote'
import { createId } from '../../../domain/ids'
import { isSolvedPattern } from '../../../domain/scramble'
import { repositories } from '../../../storage/database'
import { Button } from '../../ui/Button'
import { Cue } from '../../ui/CubeCue'
import { Moves } from '../../ui/Moves'
import { useNow } from '../cases/hooks'
import { buildAttempt } from '../lookahead/attempt'
import { Stage, big, clock, row, say, type StageTone } from '../Stage'
import { useRoutedScramble } from '../useRoutedScramble'
import { SessionStrip, type RoundResult } from './SessionStrip'

type Phase = 'scrambling' | 'memo' | 'turning' | 'solved' | 'failed'
type Times = { memoAt: number; turnAt?: number; endAt?: number }

const seconds = (ms: number) => (ms / 1000).toFixed(1)

/** Memorise from the cube in your hands, close your eyes, solve it. No typing. */
export function BlindSolve() {
  const { scramble, generate, follow } = useRoutedScramble()
  const [phase, setPhase] = useState<Phase>('scrambling')
  const [times, setTimes] = useState<Times>({ memoAt: 0 })
  const [results, setResults] = useState<RoundResult[]>([])
  const [error, setError] = useState('')
  const live = useRef({ phase: 'scrambling' as Phase, times: { memoAt: 0 } as Times, scramble: '' })
  const now = useNow(phase === 'memo' || phase === 'turning')

  const go = useCallback((next: Phase, patch: Partial<Times> = {}) => {
    live.current = { ...live.current, phase: next, times: { ...live.current.times, ...patch } }
    setPhase(next)
    setTimes(live.current.times)
  }, [])

  const begin = useCallback(() => {
    go('scrambling', { memoAt: 0, turnAt: undefined, endAt: undefined })
    void generate().then((routed) => { live.current.scramble = routed?.moves.join(' ') ?? '' })
  }, [generate, go])
  useEffect(() => { begin() }, [begin])

  const finish = useCallback((success: boolean) => {
    const { times: { memoAt, turnAt } } = live.current
    const endedAt = performance.now()
    go(success ? 'solved' : 'failed', { endAt: endedAt })
    setResults((existing) => [...existing, { allRight: success, partsRight: success ? 1 : 0, parts: 1, memoMs: (turnAt ?? endedAt) - memoAt }].slice(-100))
    const id = createId()
    void repositories.attempts.put(buildAttempt({
      caseId: 'bld-solve', family: 'bld-memo', protocol: 'memo-recall', generatorId: 'random-state', seed: id, scramble: live.current.scramble, constraintHash: 'bld-solve',
      answer: success ? 'solved' : 'not solved', expectedAnswer: 'solved', success, completeMoveStream: true, note: 'Blind solve checked by the state of the cube'
    }, { input: 'smart-cube', startedAt: memoAt, answerOpenedAt: turnAt ?? endedAt, endedAt })).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'This attempt could not be saved'))
  }, [go])

  useEffect(() => subscribeResolvedMoves((resolved) => {
    if (live.current.phase === 'scrambling') {
      if (follow(resolved.pattern)?.complete) go('memo', { memoAt: performance.now() })
      return
    }
    if (live.current.phase !== 'memo' && live.current.phase !== 'turning') return
    if (live.current.phase === 'memo') go('turning', { turnAt: performance.now() })
    void isSolvedPattern(resolved.pattern).then((solved) => { if (solved && live.current.phase === 'turning') finish(true) }).catch(() => undefined)
  }), [follow, finish, go])

  useFullTurn(phase === 'turning', () => finish(false))
  useAnyTurn(phase === 'solved' || phase === 'failed', begin)

  const over = phase === 'solved' || phase === 'failed'
  const memoMs = (times.turnAt ?? now) - times.memoAt
  const turnMs = times.turnAt === undefined ? 0 : (times.endAt ?? now) - times.turnAt
  const tone: StageTone = phase === 'solved' ? 'right' : phase === 'failed' ? 'wrong' : phase === 'scrambling' ? 'calm' : 'turn'
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '5' })}>
      <SessionStrip results={results} />
      <Stage label="Blind solve" tone={tone}>
        {phase === 'scrambling' && (
          <>
            <p className={say}>Scramble with white on top and green in front. The memo clock starts when it matches.</p>
            <div className={css({ minH: '4rem' })}>{scramble ? <Moves label="Scramble" moves={scramble.moves} done={scramble.done} offTrack={scramble.offTrack} align="flex-start" size={{ base: '26px', md: '44px' }} /> : <span className={say}>Working out a scramble from your cube.</span>}</div>
            {scramble?.offTrack && <p role="status" className={css({ fontSize: 'lg', fontWeight: 'semibold' })}>Off the scramble. Undo the last turn.</p>}
          </>
        )}
        {phase === 'memo' && (
          <>
            <p className={big}>Memorise it.</p>
            <p className={clock}>{seconds(memoMs)}</p>
            <p className={say}>Then close your eyes and solve. Your first turn stops the memo clock.</p>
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
            <p className={css({ fontSize: 'xl', fontWeight: 'bold', fontVariantNumeric: 'tabular-nums' })}>{seconds(memoMs)} s memo, {seconds(turnMs)} s turning</p>
            <div className={row}><Button variant="solid" onClick={begin}>Next one <Cue /></Button></div>
          </>
        )}
        {error && <p role="alert" className={css({ fontSize: 'sm' })}>{error}</p>}
      </Stage>
    </div>
  )
}
