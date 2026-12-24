import { useEffect, useState, type ReactNode } from 'react'
import { css } from 'styled-system/css'
import { navigate } from '../../app/route'
import { composeSession, type Block, type CoachData, type SessionPlan } from '../../coaching/compose'
import { caseRecords } from '../../coaching/run/caseRecords'
import type { RunEngine, RunState } from '../../coaching/run/engine'
import { createRun, isOpen, pauseRun, readRun, type RunKind, type SavedRun } from '../../coaching/run/savedRun'
import { useCoachRun } from '../../coaching/run/useCoachRun'
import { loadCoachData } from '../../coaching/useCoachData'
import { canSpeak, say, useVoice } from '../../coaching/voice'
import { trackedPattern, useCubeConnection } from '../../device/CubeConnection'
import type { AlgorithmRecord } from '../../domain/models'
import { repositories } from '../../storage/database'
import { Cube3D } from '../solve/Cube3D'
import { useHoldRotation, usePuzzle } from '../train/cases/hooks'
import { CaseWork } from './CaseWork'
import { CubeCheck } from './CubeCheck'
import { LiveSolve } from './LiveSolve'
import { MoveLine } from './MoveLine'
import { SessionEnd } from './SessionEnd'
import { TurnTrace } from './TurnTrace'
import { useLiveCube } from './useLiveCube'

type Loaded = { run: SavedRun; data: CoachData; records: Map<string, AlgorithmRecord> }

const quiet = css({ minH: '44px', px: '3', borderRadius: 'control', bg: 'transparent', color: 'inkVariant', fontSize: 'sm', cursor: 'pointer', _hover: { color: 'ink', bg: 'floating' }, _focusVisible: { outline: '2px solid', outlineColor: 'green', outlineOffset: '2px' } })
const spoken = css({ fontSize: { base: '22px', lg: '30px' }, lineHeight: '1.15', fontWeight: 'semibold', letterSpacing: '-0.02em', textWrap: 'balance' })
const command = css({ fontSize: { base: '28px', md: '44px' }, lineHeight: '1.1', fontWeight: 'semibold', letterSpacing: '-0.025em', textAlign: 'center', textWrap: 'balance', maxW: '22ch' })

async function loadSession(kind: RunKind): Promise<Loaded | undefined> {
  pauseRun(false)
  const [saved, data, stored] = await Promise.all([readRun(kind), loadCoachData(), repositories.algorithms.all()])
  if (!isOpen(saved) && kind === 'drill') return undefined
  const run = isOpen(saved) ? saved : await createRun(composeSession(data, 'short'))
  return { run, data, records: caseRecords(run.plan.blocks.flatMap((block) => (block.kind === 'cases' ? block.caseIds : [])), stored) }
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
      if (!cancelled) setError(reason instanceof Error ? reason.message : 'Local storage could not be opened')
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
  const { engine, state, error } = useCoachRun(run, puzzle, rotation, records)
  const [voice, toggleVoice] = useVoice()
  const connected = Boolean(useCubeConnection().handle)
  const alg = useLiveCube(connected)
  const block = run.plan.blocks[state.blockIndex]
  const last = state.last

  useEffect(() => {
    if (connected && !trackedPattern()) engine?.restartRep()
  }, [connected, engine])
  useEffect(() => {
    if (voice && last) say(`${last.headline} ${last.cue}`)
  }, [voice, last])

  if (state.phase === 'finished' && engine) return <SessionEnd plan={run.plan} results={state.results} before={data.attempts} />

  return (
    <div className={css({ flex: '1', display: 'flex', flexDirection: 'column', minH: '0' })}>
      <h1 className={css({ srOnly: true })}>Coached session</h1>
      <SessionBar plan={run.plan} state={state} engine={engine} voice={voice} onVoice={toggleVoice} />
      {error && <p role="alert" className={css({ px: '6', py: '2', fontSize: 'sm', color: 'error' })}>{error}</p>}
      <div className={css({ flex: '1', display: 'grid', gridTemplateColumns: { base: '1fr', lg: 'minmax(0, 1fr) 22rem' }, gridTemplateRows: { base: 'auto 1fr', lg: '1fr' }, minH: '0' })}>
        <section aria-label="Your turn" className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: { lg: 'center' }, gap: { base: '5', lg: '8' }, px: { base: '4', lg: '10' }, py: { base: '5', lg: '8' }, minW: '0' })}>
          <CubeCheck />
          <Work block={block} state={state} data={data} ready={Boolean(engine)} />
          <div className={css({ w: { base: '170px', lg: '240px' }, h: { base: '170px', lg: '240px' } })}><Cube3D setupAlg={alg} viewRotation={rotation} /></div>
        </section>
        <aside aria-label="Coach" className={css({ order: { base: '-1', lg: '0' }, display: 'flex', flexDirection: 'column', gap: { base: '4', lg: '6' }, p: { base: '4', lg: '8' }, borderColor: 'floating', borderLeftWidth: { lg: '1px' }, borderBottomWidth: { base: '1px', lg: '0' }, minW: '0' })}>
          <CoachWords block={block} state={state} />
        </aside>
      </div>
    </div>
  )
}

function SessionBar({ plan, state, engine, voice, onVoice }: { plan: SessionPlan; state: RunState; engine?: RunEngine; voice: boolean; onVoice(): void }) {
  return (
    <div className={css({ display: 'flex', alignItems: 'center', columnGap: '3', px: { base: '4', lg: '6' }, py: '2', borderBottomWidth: '1px', borderColor: 'floating', flexWrap: 'wrap' })}>
      <ol aria-label="Session progress" className={css({ flex: '1', minW: '12rem', display: 'flex', gap: '1.5', listStyle: 'none', p: '0', m: '0' })}>
        {plan.blocks.map((block, index) => {
          const done = index < state.blockIndex ? block.reps : index === state.blockIndex ? state.rep : 0
          return (
            <li key={block.id} aria-current={index === state.blockIndex ? 'step' : undefined} aria-label={`${block.title}, ${done} of ${block.reps}`} className={css({ h: '2', borderRadius: 'pill', bg: 'floating', overflow: 'hidden' })} style={{ flexGrow: block.reps }}>
              <span className={css({ display: 'block', h: 'full', bg: 'green', transition: 'width 200ms', _motionReduce: { transition: 'none' } })} style={{ width: `${(done / block.reps) * 100}%` }} />
            </li>
          )
        })}
      </ol>
      <div className={css({ display: 'flex', alignItems: 'center' })}>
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
  return (
    <>
      <div aria-live="polite" className={css({ display: 'flex', flexDirection: 'column', gap: '3', minH: { lg: '12rem' } })}>
        {last ? (
          <>
            <p data-testid="coach-verdict" data-clean={last.clean} className={spoken} style={last.clean ? { color: 'var(--colors-green)' } : undefined}>{last.headline}</p>
            <p className={css({ fontSize: 'md', lineHeight: '1.5' })}>{last.cue}</p>
            {last.trace && <TurnTrace trace={last.trace} />}
          </>
        ) : (
          <>
            {before && <p data-testid="coach-verdict" className={css({ fontSize: 'md', lineHeight: '1.5', color: before.clean ? 'green' : 'inkVariant' })}>{before.headline}</p>}
            <p className={spoken}>{before ? `Now: ${block?.title}` : block?.title}</p>
          </>
        )}
      </div>
      {block && (
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '4', fontSize: 'sm', lineHeight: '1.55', color: 'inkVariant' })}>
          <p className={css({ color: 'ink' })}>{block.rule}</p>
          <RepMarks block={block} state={state} />
          <p className={css({ display: { base: 'none', lg: 'block' } })}>{block.kind === 'solves' ? 'These count as normal solves too.' : 'Turn any side four times to skip one.'}</p>
        </div>
      )}
    </>
  )
}

function RepMarks({ block, state }: { block: Block; state: RunState }) {
  const mine = state.results.filter((result) => result.blockId === block.id)
  const clean = mine.filter((result) => result.clean).length
  return (
    <span role="img" aria-label={`${clean} clean of ${mine.length} done, ${block.reps} in this part`} className={css({ display: 'flex', flexWrap: 'wrap', gap: '1' })}>
      {Array.from({ length: block.reps }, (_, index) => (
        <span key={index} className={css({ w: '3', h: '3', borderRadius: '2px', borderWidth: '1px', borderColor: mine[index]?.clean ? 'green' : mine[index] ? 'outline' : 'floating', bg: mine[index]?.clean ? 'green' : mine[index] ? 'floating' : 'transparent' })} />
      ))}
    </span>
  )
}

function Work({ block, state, data, ready }: { block: Block | undefined; state: RunState; data: CoachData; ready: boolean }) {
  if (!block || !ready) return <p role="status" className={css({ color: 'inkVariant' })}>Setting up.</p>
  if (block.kind === 'solves') return <LiveSolve />
  const cases = block.kind === 'cases'
  const go = cases ? 'Go.' : block.rung.pairs ? 'Find your first pair. Then go.' : 'Plan the whole cross. Then go.'
  const during = cases ? 'All the way through.' : block.rung.pairs ? 'Keep it moving.' : 'Do not stop.'
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5', w: 'full', maxW: '46rem', minH: { base: '11rem', lg: '17rem' }, justifyContent: 'center' })}>
      {cases && state.record && <CaseWork block={block} rep={state.rep} record={state.record} data={data} />}
      {state.phase === 'setup' && state.setup && (
        <>
          <p className={css({ fontSize: 'sm', color: 'inkVariant' })}>{cases ? 'Set it up' : 'Mix the cube'}</p>
          <MoveLine label="Setup turns" {...state.setup} />
        </>
      )}
      {state.phase === 'routing' && <p role="status" className={css({ color: 'inkVariant' })}>Next one.</p>}
      {state.phase === 'ready' && <p data-testid="coach-go" className={command}>{go}</p>}
      {state.phase === 'turning' && <p className={command}>{during}</p>}
    </div>
  )
}
