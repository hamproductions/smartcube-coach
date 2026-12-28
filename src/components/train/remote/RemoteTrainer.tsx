import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import { clearPlanHandoff, readPlanHandoff } from '../../../coaching/handoff'
import { suspendSolveCapture } from '../../../device/CubeConnection'
import { artStyleFor } from '../../../domain/caseArt'
import { reportedSides } from '../../../domain/cubeHold'
import { caseTitle } from '../../../domain/caseTitle'
import { heldSetup } from '../../../domain/heldSetup'
import type { AlgorithmRecord, TrainerAttempt } from '../../../domain/models'
import { setCriticalActivity } from '../../../pwa/register'
import { useConnectAction } from '../../shell/CubeStatus'
import { Cube3D, type Lean } from '../../solve/Cube3D'
import { CasePicture } from '../../ui/CaseTag'
import { BluetoothIcon } from '../../ui/Icon'
import { Moves } from '../../ui/Moves'
import { seconds, useCaseLibrary, useHoldRotation, useKeys, useNow, usePuzzle, useRemembered } from '../cases/hooks'
import type { CaseSet } from '../cases/catalogue'
import { RecognizeSession } from '../cases/RecognizeSession'
import { CaseSheet } from './CaseSheet'
import { CHOICE_KEY, FIRST_CHOICE, WAYS, canName, chosenCases, wayOf, type Choice } from './choice'
import { connect as connectKey, main, pill, plain, quiet } from './look'
import { Results, ResultsSheet } from './Results'
import { savedResults, savedRuns, withFresh, type RemoteResult } from './savedResults'
import { useLean } from './useLean'
import { useRemoteCases, type RunInHand } from './useRemoteCases'

const page = css({ flex: '1', minH: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', bg: 'body', color: 'onBody' })

/** A case on the screen, and the cube in the hands to turn it with. Nothing asks what state that cube is in. */
export function RemoteTrainer({ wanted }: { wanted?: CaseSet } = {}) {
  const [choice, remember, ready] = useRemembered<Choice>(CHOICE_KEY, FIRST_CHOICE)
  const library = useCaseLibrary(ready ? choice.set : undefined)
  const puzzle = usePuzzle()
  const rotation = useHoldRotation()
  const { link, connect } = useConnectAction()
  const [picking, setPicking] = useState(false)
  const [looking, setLooking] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const [given, setGiven] = useState<string[]>()

  useEffect(() => {
    void suspendSolveCapture(true)
    setCriticalActivity(true)
    return () => {
      void suspendSolveCapture(false)
      setCriticalActivity(false)
    }
  }, [])

  useEffect(() => {
    if (ready && wanted) remember((current) => current.set === wanted ? {} : { set: wanted, subset: 'All', learning: 'All' })
  }, [ready, wanted, remember])

  useEffect(() => {
    if (!library.loaded || !ready) return
    const handoff = readPlanHandoff('cases')
    if (!handoff?.caseIds?.some((id) => library.algorithms.some((record) => record.id === id))) return
    clearPlanHandoff()
    setGiven(handoff.caseIds)
  }, [library.loaded, library.algorithms, ready])

  const shownChoice = useMemo(() => given ? { ...choice, picked: { ...choice.picked, [choice.set]: given } } : choice, [choice, given])
  const chosen = useMemo(() => chosenCases(shownChoice, library.algorithms), [shownChoice, library.algorithms])
  const pool = useSteadyPool(chosen.pool, library.algorithms, `${JSON.stringify([shownChoice.set, shownChoice.subset, shownChoice.learning, shownChoice.picked[shownChoice.set]])} ${chosen.inSet.length}`)

  const record = useCallback(async (attempt: TrainerAttempt, updated: AlgorithmRecord) => {
    await library.saveAttempt(attempt)
    await library.saveAlgorithms([updated])
  }, [library.saveAttempt, library.saveAlgorithms])

  const way = wayOf(choice)
  const saved = useMemo(() => savedResults(library.attempts, chosen.inSet), [library.attempts, chosen.inSet])
  const runs = useMemo(() => savedRuns(library.attempts, new Set(chosen.inSet.map((entry) => entry.id))), [library.attempts, chosen.inSet])
  const [removed, setRemoved] = useState<Set<string>>(new Set())
  const [peeked, setPeeked] = useState<string>()
  const { pose, lean, isLive, upright, atOnce } = useLean(rotation, choice.gyro !== false)
  const isAsking = way === 'name'
  const isShown = useCallback((caseId: string) => way === 'learn' || peeked === caseId, [way, peeked])
  const run = useRemoteCases({ puzzle, rotation, pose, pool, attempts: library.attempts, history: saved, order: choice.order, failedFirst: choice.failedFirst, isRun: way === 'run', algorithmShown: isShown, active: !picking && !looking && !isAsking, onShown: atOnce, onRecord: record })
  const results = useMemo(() => withFresh(saved, run.results.filter((result) => chosen.inSet.some((entry) => entry.id === result.record.id)), removed), [saved, run.results, chosen.inSet, removed])
  const cube = Boolean(link.handle)
  const { remote } = run
  const peek = () => setPeeked((current) => current === remote?.record.id ? undefined : remote?.record.id)
  const remove = (id: string) => {
    setRemoved((current) => new Set(current).add(id))
    run.forget(id)
    void library.removeAttempt(id)
  }

  useKeys((key) => {
    if (key === 'Space' && !cube) run.press()
    else if (key === 'ArrowRight' || key === 'n') run.go('next')
    else if (key === 'ArrowLeft' || key === 'b') run.go('again')
    else if (key === 'h') peek()
    else return false
    return true
  }, !picking && !looking && !isAsking)

  if (library.error && !library.loaded) return <div className={page}><p role="alert" className={css({ p: '8' })}>Local storage could not be opened: {library.error}. Close other tabs of this app and reload.</p></div>

  const change = (patch: Partial<Choice>) => {
    setGiven(undefined)
    remember(patch)
  }
  const practise = (caseIds: string[]) => {
    setLooking(false)
    change({ picked: { ...choice.picked, [choice.set]: caseIds }, ...(way === 'name' ? { way: 'drill' } : {}) })
  }
  const isEmpty = library.loaded && library.building !== choice.set && !pool.length
  const count = chosen.byHand.length ? `${pool.length} picked` : `all ${pool.length}`
  const shelf = { set: choice.set, results, runs, onPractise: practise, onRemove: remove }
  const isOver = run.run?.endedAt !== undefined
  return (
    <div className={page}>
      <h1 className={css({ srOnly: true })}>Train</h1>
      <div className={css({ display: 'grid', gridTemplateColumns: { base: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 19rem' }, w: 'full', maxW: '1360px', flex: '1', minH: '0' })}>
        <div className={css({ minW: '0', minH: '0', display: 'flex', flexDirection: 'column', gap: '2', px: { base: '3', md: '6' }, pt: { base: '1', md: '5' }, pb: { base: '3', md: '6' } })}>
          <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '2' })}>
            <button ref={opener} type="button" aria-haspopup="dialog" className={plain} disabled={!library.loaded} onClick={() => setPicking(true)}>
              <strong className={css({ fontSize: 'md', fontWeight: 'bold' })}>{choice.set}</strong>{' '}
              <span className={css({ color: 'onBodyDim', fontWeight: 'medium' })}>{library.loaded ? count : 'Loading'}</span>
              <span aria-hidden className={css({ w: '0', h: '0', borderLeft: '5px solid transparent', borderRight: '5px solid transparent', borderTop: '6px solid', borderTopColor: 'face' })} />
            </button>
            <button type="button" aria-haspopup="dialog" className={cx(plain, css({ ml: 'auto', lg: { display: 'none' } }))} disabled={!library.loaded} onClick={() => setLooking(true)}>Results</button>
            <a href={routeHref({ section: 'train', detail: 'more' })} className={cx(quiet, css({ lg: { ml: 'auto' } }))}>More</a>
            <div role="group" aria-label="Way to practise" className={css({ display: 'grid', gridAutoFlow: 'column', gridAutoColumns: '1fr', gap: '1.5', w: 'full', maxW: { md: '560px' }, mx: 'auto' })}>
              {WAYS.filter((entry) => entry.way !== 'name' || canName(choice.set)).map((entry) => <button key={entry.way} type="button" aria-pressed={way === entry.way} className={cx(pill, css({ px: '1' }))} onClick={() => remember({ way: entry.way })}>{entry.label}</button>)}
            </div>
          </div>

          {isAsking && library.loaded && pool.length > 0 ? (
            <div className={css({ flex: '1', overflowY: 'auto', borderRadius: 'card', bg: 'surface', color: 'ink', p: { base: '3', md: '5' } })}>
              <RecognizeSession key={choice.set} pool={pool} available={chosen.inSet} attempts={library.attempts} rotation={rotation} onRecord={record} onEnd={() => remember({ way: 'drill' })} />
            </div>
          ) : (
            <>
              <div className={css({ flex: '1 1 200px', minH: '130px', containerType: 'size', display: 'grid', placeItems: 'center' })}>
                {isOver && run.run ? <RunOver run={run.run} /> : (
                  <div role={isEmpty ? undefined : 'img'} aria-label={isEmpty ? undefined : 'The case'} onClick={isLive ? upright : undefined} className={css({ w: 'min(100cqw, 100cqh)', aspectRatio: '1', maxW: '680px' })}>
                    {isEmpty && <NothingLeft choice={choice} onAll={() => change({ subset: 'All', learning: 'All', picked: { ...choice.picked, [choice.set]: [] } })} />}
                    {remote && pool.length > 0 && <CaseCube record={remote.record} turned={isLive ? remote.turned : remote.shown} rotation={rotation} lean={lean} />}
                  </div>
                )}
              </div>

              <div className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: { base: '2', md: '3' }, textAlign: 'center' })}>
                <Clock startedAt={run.run ? run.run.startedAt : run.startedAt} endedAt={run.run?.endedAt} last={run.run ? undefined : results.at(-1)} byHand={!cube} canStart={Boolean(remote) || isOver} onPress={run.press} />
                {run.run ? <RunSoFar run={run.run} /> : <LastFive results={results} />}
                {run.error && <p role="alert" className={css({ fontSize: 'sm', color: 'stop' })}>{run.error}</p>}
                {remote && isShown(remote.record.id) && <Algorithm steps={remote.steps} done={remote.done} back={remote.turns ? remote.wayBack : []} />}
                {!isOver && (
                  <div className={css({ display: 'flex', gap: '2', justifyContent: 'center' })}>
                    <button type="button" className={plain} onClick={() => run.go('again')}>Again</button>
                    {way !== 'learn' && <button type="button" className={plain} aria-pressed={Boolean(remote && isShown(remote.record.id))} onClick={peek}>Show algorithm</button>}
                    <button type="button" className={plain} onClick={() => run.go('next')}>{run.run ? 'Skip' : 'Next'}</button>
                  </div>
                )}
                {cube
                  ? <p className={css({ fontSize: 'sm', color: 'onBodyDim', lineHeight: '1.4' })}>{isOver ? 'Any turn starts the next one.' : `Any side 4 times: ${run.run ? 'skip' : 'next'}. 4 times back: again.`}</p>
                  : <button type="button" onClick={() => void connect()} disabled={link.connecting} className={connectKey}><BluetoothIcon size={16} />{link.connecting ? 'Connecting' : 'Connect your cube and turn'}</button>}
              </div>
            </>
          )}
        </div>
        <aside aria-label="Results" className={css({ display: { base: 'none', lg: 'block' }, minH: '0', overflowY: 'auto', p: '5', borderLeftWidth: '1px', borderColor: 'key' })}>{library.loaded && <Results {...shelf} />}</aside>
      </div>
      {picking && <CaseSheet choice={shownChoice} chosen={chosen} building={library.building === choice.set} onChange={change} onClose={() => setPicking(false)} opener={opener} />}
      {looking && <ResultsSheet {...shelf} onClose={() => setLooking(false)} />}
    </div>
  )
}

/** Practising changes what is learned, and with it what a filter finds. The cases in hand stay until something else is chosen. */
function useSteadyPool(found: AlgorithmRecord[], algorithms: AlgorithmRecord[], choice: string) {
  const held = useRef<{ choice: string; ids: string[] }>({ choice: '', ids: [] })
  return useMemo(() => {
    if (held.current.choice !== choice) held.current = { choice, ids: found.map((record) => record.id) }
    const byId = new Map(algorithms.map((record) => [record.id, record]))
    return held.current.ids.flatMap((id) => byId.get(id) ?? [])
  }, [choice, found, algorithms])
}

function NothingLeft({ choice, onAll }: { choice: Choice; onAll: () => void }) {
  const which = choice.learning === 'Unlearned' ? 'new ' : choice.learning === 'All' ? '' : `${choice.learning.toLowerCase()} `
  return (
    <div role="status" className={css({ h: 'full', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4', textAlign: 'center' })}>
      <p className={css({ fontSize: 'lg', fontWeight: 'semibold' })}>No {which}cases in {choice.set}{choice.subset === 'All' ? '' : ' in this group'}.</p>
      <button type="button" className={main} onClick={onAll}>Practise all of them</button>
    </div>
  )
}

function CaseCube({ record, turned, rotation, lean }: { record: AlgorithmRecord; turned: string[]; rotation: string; lean: Lean }) {
  const style = artStyleFor(record.set) ?? 'full'
  const setupAlg = [rotation, heldSetup(record.setup), ...turned].filter(Boolean).join(' ')
  return <Cube3D setupAlg={setupAlg} lean={lean} mask={{ style, top: reportedSides(rotation).U }} from={record.orientations[0]?.endsWith('L') && record.set === 'F2L' ? 'left' : 'right'} />
}

const line = css({ minH: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3', fontSize: 'sm', color: 'onBodyDim', fontVariantNumeric: 'tabular-nums' })

function Clock({ startedAt, endedAt, last, byHand, canStart, onPress }: { startedAt?: number; endedAt?: number; last?: RemoteResult; byHand: boolean; canStart: boolean; onPress: () => void }) {
  const running = startedAt !== undefined && endedAt === undefined
  const now = useNow(running)
  const rested = endedAt !== undefined && startedAt !== undefined ? seconds(endedAt - startedAt) : last ? (last.success ? seconds(last.turnMs) : 'Missed') : '0.00'
  const text = running ? seconds(Math.max(0, now - startedAt)) : rested
  const isGood = !running && (endedAt !== undefined || last?.success)
  const look = cx(css({ fontSize: { base: '60px', md: '88px' }, lineHeight: '0.95', fontWeight: 'heavy', letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums' }), isGood ? css({ color: 'go' }) : !running && last ? css({ color: 'stop' }) : '')
  if (byHand) return <button type="button" disabled={!canStart} aria-label={running ? 'Stop the clock' : 'Start the clock'} onClick={onPress} className={cx(look, css({ cursor: 'pointer', px: '6', borderRadius: 'control', _focusVisible: { outline: '3px solid', outlineColor: 'onBody' } }))}>{text}</button>
  return <p aria-label="Timer" className={look}>{text}</p>
}

/** What was just done, small, because the next case already asks for the eyes. */
function LastFive({ results }: { results: RemoteResult[] }) {
  const last = results.at(-1)
  if (!last) return <p className={line}>The first turn starts the clock.</p>
  const title = caseTitle(last.record.name)
  return (
    <p className={line}>
      <span>Last</span>
      <CasePicture record={last.record} size={32} silent={Boolean(title)} />
      {title && <span className={css({ color: 'onBody', fontWeight: 'semibold' })}>{title}</span>}
      {last.isBest && <strong className={css({ px: '2', py: '0.5', borderRadius: '6px', bg: 'go', color: 'body' })}>Your best</strong>}
      {results.length > 1 && <span aria-label="Times before" className={css({ lg: { display: 'none' } })}>{results.slice(-5, -1).reverse().map((result) => (result.success ? seconds(result.turnMs) : 'missed')).join('  ')}</span>}
    </p>
  )
}

function RunSoFar({ run }: { run: RunInHand }) {
  const solved = run.results.filter((result) => result.success).length
  if (run.endedAt !== undefined) return <p className={line}>{solved} of {run.cases} solved</p>
  return <p className={line}>{run.startedAt === undefined ? `${run.cases} cases against one clock. The first turn starts it.` : `Case ${Math.min(run.results.length + 1, run.cases)} of ${run.cases}`}</p>
}

/** What a run was made of, the longest first. */
function RunOver({ run }: { run: RunInHand }) {
  const slowest = [...run.results].sort((a, b) => Number(a.success) - Number(b.success) || b.turnMs + (b.lookMs ?? 0) - a.turnMs - (a.lookMs ?? 0))
  return (
    <ol aria-label="Cases of this run, longest first" className={css({ listStyle: 'none', m: '0', p: '0', w: 'full', h: 'full', overflowY: 'auto', display: 'grid', alignContent: 'start', gap: '1.5', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))' })}>
      {slowest.map((result) => (
        <li key={result.id} className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1', py: '2', borderRadius: 'sticker', bg: 'key', fontSize: 'sm', fontVariantNumeric: 'tabular-nums' })}>
          <CasePicture record={result.record} size={64} />
          <strong className={result.success ? '' : css({ color: 'stop' })}>{result.success ? seconds(result.turnMs + (result.lookMs ?? 0)) : 'Missed'}</strong>
        </li>
      ))}
    </ol>
  )
}

/** Further away than this, starting the case again is quicker than going back. */
const LONGEST_WAY_BACK = 5

function Algorithm({ steps, done, back }: { steps: string[]; done: number; back: string[] }) {
  if (back.length > LONGEST_WAY_BACK) return <p role="status" className={css({ fontSize: 'md', fontWeight: 'semibold' })}>Off the algorithm. Start again.</p>
  if (back.length > 0) return <p role="status" className={css({ fontSize: '22px', fontWeight: 'bold', wordSpacing: '0.15em' })}><span className={css({ fontSize: 'sm', fontWeight: 'medium', color: 'onBodyDim', mr: '2', wordSpacing: 'normal' })}>Back with</span>{back.join(' ')}</p>
  return <Moves label="Algorithm" moves={steps} done={done} size={{ base: '20px', md: '30px' }} />
}
