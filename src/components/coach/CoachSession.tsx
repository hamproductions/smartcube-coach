import { useEffect, useState, type ReactNode } from 'react'
import { css } from 'styled-system/css'
import { navigate } from '../../app/route'
import { composeSession, type Block, type CoachData, type SessionPlan } from '../../coaching/compose'
import { caseRecords } from '../../coaching/run/caseRecords'
import type { RunEngine, RunState } from '../../coaching/run/engine'
import { createRun, isOpen, pauseRun, readRun, type RunKind, type SavedRun } from '../../coaching/run/savedRun'
import { useCubeInUse } from '../../device/restingCube'
import { useCoachRun } from '../../coaching/run/useCoachRun'
import { loadCoachData } from '../../coaching/useCoachData'
import { setCurrentKind } from '../../device/currentKind'
import { canSpeak, say, useVoice } from '../../coaching/voice'
import { reportedSides } from '../../domain/cubeHold'
import type { AlgorithmRecord } from '../../domain/models'
import { repositories } from '../../storage/database'
import { Cube3D } from '../solve/Cube3D'
import { useHoldRotation, usePuzzle } from '../train/cases/hooks'
import { useCover } from '../train/remote/useCover'
import { useLean } from '../train/remote/useLean'
import { CaseWork } from './CaseWork'
import { CubeCheck } from './CubeCheck'
import { LiveSolve } from './LiveSolve'
import { SessionEnd } from './SessionEnd'
import { command, work } from './stage'
import { TurnTrace } from './TurnTrace'

type Loaded = { run: SavedRun; data: CoachData; records: Map<string, AlgorithmRecord> }

const quiet = css({ minH: '44px', px: '3', borderRadius: 'control', bg: 'key', color: 'onBody', fontSize: 'sm', fontWeight: 'medium', cursor: 'pointer', _hover: { bg: '#3a3e46' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' } })
const spoken = css({ fontSize: { base: '30px', lg: 'clamp(36px, 3.6vw, 56px)' }, lineHeight: '1', fontWeight: 'heavy', letterSpacing: '-0.035em', textWrap: 'balance' })

async function loadSession(kind: RunKind): Promise<Loaded | undefined> {
  pauseRun(false)
  setCurrentKind('default')
  const [saved, data, stored] = await Promise.all([readRun(kind), loadCoachData(), repositories.algorithms.all()])
  if (!isOpen(saved) && kind === 'drill') return undefined
  const run = isOpen(saved) ? saved : await createRun(composeSession(data, 'short'))
  return { run, data, records: caseRecords(run.plan.blocks.flatMap((block) => ('caseIds' in block ? block.caseIds : [])), stored) }
}

export function CoachSession({ kind }: { kind: RunKind }) {
  const [loaded, setLoaded] = useState<Loaded>()
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    void loadSession(kind).then((next) => {
      if (cancelled) return
      if (next) setLoaded(next)
      else navigate({ section: 'coach' })
    }).catch((reason: unknown) => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : 'Your saved solves could not be opened')
    })
    return () => { cancelled = true }
  }, [kind])
  if (error) return <Centre><p role="alert" className={css({ color: 'error' })}>{error}</p></Centre>
  if (!loaded) return <Centre><p role="status" className={css({ color: 'inkVariant' })}>Setting up your session.</p></Centre>
  return <Running key={loaded.run.id} {...loaded} />
}

function Centre({ children }: { children: ReactNode }) {
  return <div className={css({ flex: '1', display: 'grid', placeItems: 'center', p: '8' })}><h1 className={css({ srOnly: true })}>Coached session</h1>{children}</div>
}

function Running({ run, data, records }: Loaded) {
  const puzzle = usePuzzle()
  const rotation = useHoldRotation()
  const gyro = useLean(rotation, true)
  const { engine, state, error } = useCoachRun(run, puzzle, rotation, records, data, gyro)
  const [voice, toggleVoice] = useVoice()
  const block = run.plan.blocks[state.blockIndex]
  const last = state.last

  useEffect(() => {
    if (voice && last) say(`${last.headline} ${last.cue}`)
  }, [voice, last])

  useCubeInUse(state.phase === 'turning')
  /** A cross that has to go in one go is covered like the one on Train, until the plan runs out. */
  const isBlind = block?.kind === 'skill' && block.rung.skill === 'cross' && block.rung.maxStops === 0
  const isCovered = useCover(isBlind && state.phase === 'turning')

  if (state.phase === 'finished' && engine) return <SessionEnd plan={run.plan} results={state.results} before={data.attempts} />

  const mine = state.phase === 'ready' || state.phase === 'turning'
  return (
    <div className={css({ flex: '1', display: 'flex', flexDirection: 'column', minH: '0' })}>
      <h1 className={css({ srOnly: true })}>Coached session</h1>
      <SessionBar plan={run.plan} state={state} engine={engine} voice={voice} onVoice={toggleVoice} />
      {error && <p role="alert" className={css({ px: '6', py: '2', fontSize: 'sm', color: 'error' })}>{error}</p>}
      <div className={css({ flex: '1', display: 'grid', gridTemplateColumns: { base: '1fr', lg: 'minmax(20rem, 2fr) minmax(0, 3.4fr)' }, gridTemplateRows: { base: 'auto 1fr', lg: '1fr' }, minH: '0' })}>
        <CoachWords block={block} state={state} />
        <section aria-label="Your turn" className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: { base: '4', lg: '6' }, px: { base: '4', lg: '10' }, py: { base: '5', lg: '6' }, minW: '0', overflowY: { lg: 'auto' }, transition: 'background 160ms' }, mine ? { bg: 'cube.d', color: 'body' } : {}, block?.kind === 'solves' && { justifyContent: 'flex-start' })}>
          {block?.kind !== 'solves' && <CubeCheck isReal={false} />}
          <Work block={block} state={state} data={data} ready={Boolean(engine)} />
          {block?.kind !== 'solves' && <div className={css({ w: { base: 'min(76vw, 40dvh)', lg: 'min(50dvh, 480px)' }, aspectRatio: '1', flexShrink: '0' })}><Cube3D setupAlg={[rotation, state.cube].filter(Boolean).join(' ')} lean={gyro.lean} mask={isCovered ? { style: 'covered', top: reportedSides(rotation).U } : undefined} /></div>}
          {block?.kind === 'solves' && <CubeCheck isReal />}
        </section>
      </div>
    </div>
  )
}

function SessionBar({ plan, state, engine, voice, onVoice }: { plan: SessionPlan; state: RunState; engine?: RunEngine; voice: boolean; onVoice(): void }) {
  return (
    <div className={css({ display: 'flex', alignItems: 'center', columnGap: '5', rowGap: '2', px: { base: '3', md: '4' }, py: '2', bg: 'body', color: 'onBody', flexWrap: 'wrap' })}>
      <ol aria-label="Session progress" className={css({ flex: '1', minW: '14rem', display: 'flex', gap: { base: '2', md: '4' }, listStyle: 'none', p: '0', m: '0' })}>
        {plan.blocks.map((block, index) => {
          const mine = state.results.filter((result) => result.blockId === block.id)
          const done = index < state.blockIndex ? block.reps : index === state.blockIndex ? state.rep : 0
          return (
            <li key={block.id} aria-current={index === state.blockIndex ? 'step' : undefined} aria-label={`${block.title}, ${done} of ${block.reps}`} className={css({ display: 'flex', gap: '3px' })} style={{ flexGrow: block.reps }}>
              {Array.from({ length: block.reps }, (_, rep) => (
                <span key={rep} className={css(
                  { flex: '1', h: { base: '4', md: '6' }, maxW: '9', borderRadius: '6px', bg: 'key', transition: 'background 160ms' },
                  rep < done && { bg: 'outline' }, mine[rep] && { bg: mine[rep].clean ? 'go' : 'stop' },
                  index === state.blockIndex && rep === done && { bg: 'onBody' }
                )} />
              ))}
            </li>
          )
        })}
      </ol>
      <div className={css({ display: 'flex', alignItems: 'center', gap: '1.5' })}>
        {canSpeak() && <button type="button" className={quiet} aria-pressed={voice} onClick={onVoice}>{voice ? 'Voice on' : 'Voice off'}</button>}
        <button type="button" className={quiet} disabled={!engine} onClick={() => engine?.skip()}>Skip one</button>
        <button type="button" className={quiet} onClick={() => { pauseRun(); navigate({ section: 'coach' }) }}>Stop</button>
      </div>
    </div>
  )
}

function CoachWords({ block, state }: { block: Block | undefined; state: RunState }) {
  const last = state.last?.blockId === block?.id ? state.last : undefined
  const before = last ? undefined : state.last
  const how = !last && block?.kind === 'skill' ? block.rung.how : undefined
  return (
    <aside aria-label="Coach" className={css(
      { display: 'flex', flexDirection: 'column', gap: { base: '3', lg: '6' }, p: { base: '5', lg: '9' }, minW: '0', color: 'body', bg: 'cube.d', transition: 'background 160ms', overflowY: { lg: 'auto' }, '& [data-join]': { color: 'body' } },
      last && (last.clean ? { bg: 'go' } : { bg: 'stop' }),
      // What the coach says has another length after every solve. Below the cube it moves nothing.
      block?.kind === 'solves' && { order: { base: '1', lg: '0' } }
    )}>
      <div aria-live="polite" className={css({ display: 'flex', flexDirection: 'column', gap: { base: '2', lg: '4' } })}>
        {last ? (
          <>
            <p data-testid="coach-verdict" data-clean={last.clean} className={spoken}>{last.headline}</p>
            <p className={css({ fontSize: { base: 'md', lg: 'lg' }, lineHeight: '1.4', fontWeight: 'medium' })}>{last.cue}</p>
            {last.trace && <div className={css({ pt: '1' })}><TurnTrace trace={last.trace} /></div>}
          </>
        ) : (
          <>
            {before && <p data-testid="coach-verdict" data-clean={before.clean} className={css({ fontSize: 'md', lineHeight: '1.4', fontWeight: 'medium' })}>{before.headline}</p>}
            <p className={spoken}>{before ? `Now: ${block?.title}` : block?.title}</p>
          </>
        )}
      </div>
      {block && (
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '4', fontSize: { base: 'sm', lg: 'md' }, lineHeight: '1.45' })}>
          <p className={css({ fontWeight: last ? 'normal' : 'medium', fontSize: { lg: last ? 'md' : 'lg' } })}>{block.rule}</p>
          {how && (
            <ul className={css({ display: { base: 'none', lg: 'flex' }, flexDirection: 'column', gap: '2', listStyle: 'none', p: '0', m: '0' })}>
              {how.map((line) => <li key={line} className={css({ display: 'flex', gap: '3', _before: { content: '""', flexShrink: '0', w: '3', h: '3', mt: '0.35em', borderRadius: '4px', bg: 'body' } })}>{line}</li>)}
            </ul>
          )}
          <p className={css({ display: { base: 'none', lg: 'block' }, fontSize: 'sm' })}>{block.kind === 'solves' ? 'These count as normal solves too. To drop one, turn one side round twice.' : 'Turn any side four times to skip one.'}</p>
        </div>
      )}
    </aside>
  )
}

function Work({ block, state, data, ready }: { block: Block | undefined; state: RunState; data: CoachData; ready: boolean }) {
  if (!block || !ready) return <p role="status" className={css({ fontSize: 'lg', fontWeight: 'medium' })}>Setting up.</p>
  if (block.kind === 'solves') return <LiveSolve />
  const go = block.kind === 'cases' ? 'Go.' : block.kind === 'look' ? 'Go.' : block.rung.pairs ? 'Find your first pair. Then go.' : 'Plan the whole cross. Then go.'
  const during = block.kind !== 'skill' ? 'All the way through.' : block.rung.pairs ? 'Keep it moving.' : 'Do not stop.'
  return (
    <div className={work}>
      {block.kind === 'cases' && state.record && <CaseWork block={block} rep={state.rep} record={state.record} data={data} waiting={state.phase === 'ready'} />}
      {state.phase === 'ready' && <p data-testid="coach-go" className={command}>{go}</p>}
      {state.phase === 'turning' && <p className={command}>{during}</p>}
    </div>
  )
}
