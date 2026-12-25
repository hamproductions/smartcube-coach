import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { KPattern } from 'cubing/kpuzzle'
import { css } from 'styled-system/css'
import { Button } from '../../ui/Button'
import { Cube3D } from '../../solve/Cube3D'
import { subscribeResolvedMoves, trackedPattern } from '../../../device/CubeConnection'
import { bestCross, goalReached } from '../../../domain/crossF2lPractice'
import { countTurns } from '../../../domain/turnCount'
import { heldFrame, optimalCrossFrom } from '../../../domain/crossPlan'
import { patternToPlayerAlg } from '../../../domain/cubedex/scramble'
import { useRoutedScramble } from '../useRoutedScramble'
import { useAnyTurn, useFullTurn } from '../../../device/cubeRemote'
import { Cue, SkipHint } from '../../ui/CubeCue'
import { Moves } from '../../ui/Moves'
import { Stage, algorithm, big, clock as clockText, cubeBox, row, say, type StageTone } from '../Stage'

const PAUSE_MS = 500

type Phase = 'scrambling' | 'inspecting' | 'solving' | 'done'
type Turn = { move: string; at: number }
type Result = { ms: number; inspectionMs: number; turns: number; shortest?: number; pauses: number; longestPauseMs: number; shortestCross?: string[]; start: KPattern }

const seconds = (ms: number) => (ms / 1000).toFixed(2)

export function CrossPlanOnCube({ rotation, bottomColour }: { rotation: string; bottomColour: string }) {
  const frame = useMemo(() => heldFrame(rotation), [rotation])
  const { scramble, generate, follow } = useRoutedScramble()
  const [phase, setPhase] = useState<Phase>('scrambling')
  const [now, setNow] = useState(() => performance.now())
  const [result, setResult] = useState<Result>()
  const [history, setHistory] = useState<Result[]>([])
  const run = useRef<{ phase: Phase; readyAt: number; start?: KPattern; turns: Turn[] }>({ phase: 'scrambling', readyAt: 0, turns: [] })

  const setRunPhase = useCallback((next: Phase) => { run.current.phase = next; setPhase(next) }, [])

  const nextScramble = useCallback(() => {
    run.current = { phase: 'scrambling', readyAt: 0, turns: [] }
    setPhase('scrambling')
    void generate()
  }, [generate])

  useEffect(() => { nextScramble() }, [nextScramble])

  const finish = useCallback(async (endedAt: number) => {
    const { turns, readyAt, start } = run.current
    if (!start) return
    setRunPhase('done')
    const gaps = turns.slice(1).map((turn, index) => turn.at - turns[index].at)
    const [best, solution] = await Promise.all([bestCross(start, frame.bottom), optimalCrossFrom(start, frame)])
    const entry: Result = {
      ms: endedAt - turns[0].at,
      inspectionMs: turns[0].at - readyAt,
      turns: countTurns(turns.map((turn) => turn.move)),
      shortest: best?.turns,
      pauses: gaps.filter((gap) => gap >= PAUSE_MS).length,
      longestPauseMs: gaps.length ? Math.max(...gaps) : 0,
      shortestCross: solution,
      start
    }
    setResult(entry)
    setHistory((existing) => [...existing, entry].slice(-50))
  }, [frame, setRunPhase])

  useEffect(() => subscribeResolvedMoves((resolved) => {
    const state = run.current
    const at = performance.now()
    if (state.phase === 'scrambling') {
      const followed = follow(resolved.pattern)
      if (followed?.complete) {
        state.start = resolved.pattern
        state.readyAt = at
        setRunPhase('inspecting')
      }
      return
    }
    if (state.phase === 'done') return
    if (state.phase === 'inspecting') setRunPhase('solving')
    state.turns.push(...resolved.rawMoves.map((raw) => ({ move: raw.move, at })))
    if (goalReached(resolved.pattern, { pairs: 0, face: frame.bottom })) void finish(at)
  }), [follow, finish, frame, setRunPhase])

  useEffect(() => {
    if (phase !== 'solving' && phase !== 'inspecting') return
    let id = 0
    const tick = () => { setNow(performance.now()); id = requestAnimationFrame(tick) }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [phase])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (phase === 'done' && (event.code === 'Space' || event.key === 'Enter')) { event.preventDefault(); nextScramble() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, nextScramble])

  useAnyTurn(phase === 'done' && result !== undefined, nextScramble)
  useFullTurn(phase !== 'done', nextScramble, phase === 'scrambling' ? 'scramble' : 'cross')

  const clock = phase === 'solving' && run.current.turns[0] ? now - run.current.turns[0].at : phase === 'done' && result ? result.ms : 0
  const inspecting = phase === 'inspecting' ? now - run.current.readyAt : undefined
  const solved = history.length
  const extras = history.filter((entry) => entry.shortest !== undefined)
  const averageExtra = extras.length ? extras.reduce((total, entry) => total + entry.turns - (entry.shortest ?? 0), 0) / extras.length : undefined
  const cubeAlg = (() => {
    const live = trackedPattern()
    if (phase === 'done' && result?.shortestCross) {
      try { return [patternToPlayerAlg(result.start), ...result.shortestCross.map(frame.toCube)].join(' ') } catch { return '' }
    }
    try { return live ? patternToPlayerAlg(live) : '' } catch { return '' }
  })()

  const lost = Boolean(scramble?.offTrack) && phase === 'scrambling'
  const planned = result?.pauses === 0
  const verdict = phase === 'done' || (phase === 'scrambling' && result) ? result : undefined
  const tone: StageTone = phase === 'inspecting' || phase === 'solving' ? 'turn' : phase === 'done' && result ? (planned ? 'right' : 'wrong') : 'calm'
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '5' })}>
      <section aria-label="Session" className={css({ display: 'flex', flexWrap: 'wrap', gap: '6' })}>
        <Stat title="Crosses" value={String(solved)} />
        <Stat title="No-pause crosses" value={solved ? `${Math.round((history.filter((entry) => entry.pauses === 0).length / solved) * 100)}%` : '–'} />
        <Stat title="Extra turns" value={averageExtra === undefined ? '–' : averageExtra.toFixed(1)} />
      </section>

      <Stage label="Plan on the cube" tone={tone} cube={<div className={cubeBox}><Cube3D gyro viewRotation={rotation} setupAlg={cubeAlg} /></div>}>
        {phase !== 'done' && (
          <div className={css({ minH: '3rem' })}>
            {scramble
              ? <Moves label="Scramble" moves={scramble.moves} done={scramble.done} offTrack={lost} faded={phase !== 'scrambling'} align="flex-start" size={{ base: '22px', md: '34px' }} />
              : <span className={say}>Working out a scramble from your cube.</span>}
          </div>
        )}
        <p role="status" className={phase === 'inspecting' || phase === 'solving' ? big : lost ? css({ fontSize: { base: 'md', md: 'lg' }, fontWeight: 'semibold' }) : say}>
          {phase === 'scrambling' ? (lost ? 'Off the scramble. Undo the last turn.' : 'Scramble with white on top and green in front. Nothing is timed yet.')
            : phase === 'inspecting' ? 'Plan the whole cross. Then go.'
              : phase === 'solving' ? 'Do not stop.' : ''}
        </p>
        {phase === 'inspecting' && <p className={say}>Hold it with the {bottomColour} cross on the bottom. The clock starts on your first turn.</p>}
        {(phase === 'inspecting' || phase === 'solving') && (
          <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: '5' })}>
            <strong data-testid="cross-plan-clock" className={clockText}>{seconds(clock)}</strong>
            {inspecting !== undefined && <span className={css({ fontSize: 'lg', fontWeight: 'medium', fontVariantNumeric: 'tabular-nums' })}>Inspecting {Math.floor(inspecting / 1000)}s</span>}
          </div>
        )}

        {verdict && (
          <section aria-label="Verdict" aria-live="polite" className={css({ display: 'flex', flexDirection: 'column', gap: '4', w: 'full' }, phase !== 'done' && { bg: 'surface', borderRadius: 'control', p: '4' })}>
            {phase === 'done' && <h2 className={big}>{planned ? 'In one go.' : `You stopped ${verdict.pauses === 1 ? 'once' : `${verdict.pauses} times`}.`}</h2>}
            <div className={css({ display: 'flex', flexWrap: 'wrap', columnGap: '7', rowGap: '3' })}>
              <Stat title="Time" value={seconds(verdict.ms)} />
              <Stat title="Your turns" value={String(verdict.turns)} />
              <Stat title="Shortest" value={verdict.shortest === undefined ? '–' : String(verdict.shortest)} />
              <Stat title="Pauses" value={String(verdict.pauses)} />
              <Stat title="Inspection" value={`${seconds(verdict.inspectionMs)}s`} />
            </div>
            {phase === 'done' && (
              <>
                <p className={say}>
                  {planned
                    ? (verdict.shortest !== undefined && verdict.turns > verdict.shortest + 2 ? `Planned all the way, but ${verdict.turns - verdict.shortest} turns over the shortest. Look for a shorter cross in inspection.` : 'Planned all the way through with no stops.')
                    : `The longest stop was ${seconds(verdict.longestPauseMs)}s, so part of the cross was found while turning, not planned.`}
                </p>
                {verdict.shortestCross && verdict.shortestCross.length > 0 && (
                  <div className={css({ display: 'grid', gap: '1' })}><span className={css({ fontSize: 'sm' })}>Shortest cross, playing on the cube</span><span className={algorithm}>{verdict.shortestCross.join(' ')}</span></div>
                )}
              </>
            )}
          </section>
        )}
        <div className={row}>
          {phase === 'done'
            ? <Button variant="solid" onClick={nextScramble}>Next scramble <Cue hotkey="Space" /></Button>
            : <Button onClick={nextScramble}>New scramble</Button>}
        </div>
        {phase !== 'done' && <SkipHint />}
      </Stage>
    </div>
  )
}

function Stat({ title, value }: { title: string; value: string }) {
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '0.5' })}>
      <span className={css({ fontSize: 'sm', color: 'inkVariant' })}>{title}</span>
      <strong className={css({ fontSize: 'xl', lineHeight: '1.1', fontWeight: 'bold', fontVariantNumeric: 'tabular-nums' })}>{value}</strong>
    </div>
  )
}
