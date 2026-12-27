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
import { Cube3D } from '../../solve/Cube3D'
import { CasePicture } from '../../ui/CaseTag'
import { BluetoothIcon } from '../../ui/Icon'
import { Moves } from '../../ui/Moves'
import { seconds, useCaseLibrary, useHoldRotation, useKeys, useNow, usePuzzle, useRemembered } from '../cases/hooks'
import type { CaseSet } from '../cases/catalogue'
import { CaseSheet } from './CaseSheet'
import { CHOICE_KEY, FIRST_CHOICE, chosenCases, type Choice } from './choice'
import { useRemoteCases, type RemoteResult } from './useRemoteCases'

const plain = css({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '2', minH: '44px', minW: '44px', px: '3.5', borderRadius: 'control', bg: 'key', color: 'onBody', fontSize: 'sm', fontWeight: 'semibold', textDecoration: 'none', whiteSpace: 'nowrap', cursor: 'pointer',
  _hover: { bg: '#3a3e46' }, _pressed: { bg: 'onBody', color: 'body' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '2px' }
})
const page = css({ flex: '1', minH: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', bg: 'body', color: 'onBody' })

/** A case on the screen, and the cube in the hands to turn it with. Nothing asks what state that cube is in. */
export function RemoteTrainer({ wanted }: { wanted?: CaseSet } = {}) {
  const [choice, remember, ready] = useRemembered<Choice>(CHOICE_KEY, FIRST_CHOICE)
  const library = useCaseLibrary(ready ? choice.set : undefined)
  const puzzle = usePuzzle()
  const rotation = useHoldRotation()
  const { link, connect } = useConnectAction()
  const [picking, setPicking] = useState(false)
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

  const run = useRemoteCases({ puzzle, rotation, pool, attempts: library.attempts, order: choice.order, failedFirst: choice.failedFirst, algorithmShown: choice.algorithm, active: !picking, onRecord: record })
  const cube = Boolean(link.handle)
  const toggleAlgorithm = () => remember({ algorithm: !choice.algorithm })

  useKeys((key) => {
    if (key === 'Space' && !cube) run.press()
    else if (key === 'ArrowRight' || key === 'n') run.go('next')
    else if (key === 'ArrowLeft' || key === 'b') run.go('again')
    else if (key === 'h') toggleAlgorithm()
    else return false
    return true
  }, !picking)

  if (library.error && !library.loaded) return <div className={page}><p role="alert" className={css({ p: '8' })}>Local storage could not be opened: {library.error}. Close other tabs of this app and reload.</p></div>

  const change = (patch: Partial<Choice>) => {
    setGiven(undefined)
    remember(patch)
  }
  const { remote } = run
  const isEmpty = library.loaded && library.building !== choice.set && !pool.length
  const count = chosen.byHand.length ? `${pool.length} picked` : `all ${pool.length}`
  return (
    <div className={page}>
      <h1 className={css({ srOnly: true })}>Train</h1>
      <div className={css({ w: 'full', maxW: '960px', flex: '1', minH: '0', display: 'flex', flexDirection: 'column', px: { base: '3', md: '6' }, pt: { base: '1', md: '5' }, pb: { base: '3', md: '6' } })}>
        <div className={css({ display: 'flex', justifyContent: 'space-between', gap: '2' })}>
          <button ref={opener} type="button" aria-haspopup="dialog" className={plain} disabled={!library.loaded} onClick={() => setPicking(true)}>
            <strong className={css({ fontSize: 'md', fontWeight: 'bold' })}>{choice.set}</strong>{' '}
            <span className={css({ color: 'onBodyDim', fontWeight: 'medium' })}>{library.loaded ? count : 'Loading'}</span>
            <span aria-hidden className={css({ w: '0', h: '0', borderLeft: '5px solid transparent', borderRight: '5px solid transparent', borderTop: '6px solid', borderTopColor: 'face' })} />
          </button>
          <a href={routeHref({ section: 'train', detail: 'more' })} className={cx(plain, css({ bg: 'transparent', color: 'onBodyDim' }))}>More</a>
        </div>

        <div className={css({ flex: '1 1 240px', minH: '150px', containerType: 'size', display: 'grid', placeItems: 'center' })}>
          <div role={isEmpty ? undefined : 'img'} aria-label={isEmpty ? undefined : 'The case'} className={css({ w: 'min(100cqw, 100cqh)', aspectRatio: '1', maxW: '680px' })}>
            {isEmpty && <NothingLeft choice={choice} onAll={() => change({ subset: 'All', learning: 'All', picked: { ...choice.picked, [choice.set]: [] } })} />}
            {remote && pool.length > 0 && <CaseCube record={remote.record} turned={remote.shown} rotation={rotation} />}
          </div>
        </div>

        <div className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: { base: '2', md: '3' }, textAlign: 'center' })}>
          <Clock startedAt={run.startedAt} last={run.results.at(-1)} byHand={!cube} canStart={Boolean(remote)} onPress={run.press} />
          <LastFive results={run.results} />
          {run.error && <p role="alert" className={css({ fontSize: 'sm', color: 'stop' })}>{run.error}</p>}
          {choice.algorithm && remote && <Algorithm steps={remote.steps} done={remote.done} back={remote.turns ? remote.wayBack : []} />}
          <div className={css({ display: 'flex', gap: '2', justifyContent: 'center' })}>
            <button type="button" className={plain} onClick={() => run.go('again')}>Again</button>
            <button type="button" className={plain} aria-pressed={choice.algorithm} onClick={toggleAlgorithm}>Algorithm</button>
            <button type="button" className={plain} onClick={() => run.go('next')}>Next</button>
          </div>
          {cube
            ? <p className={css({ fontSize: 'sm', color: 'onBodyDim', lineHeight: '1.4' })}>Any side 4 times: next. 4 times back: again.</p>
            : <button type="button" onClick={() => void connect()} disabled={link.connecting} className={cx(plain, css({ bg: 'cube.u', color: 'body', fontWeight: 'bold', _hover: { bg: '#e6e8ec' } }))}><BluetoothIcon size={16} />{link.connecting ? 'Connecting' : 'Connect your cube and turn'}</button>}
        </div>
      </div>
      {picking && <CaseSheet choice={shownChoice} chosen={chosen} building={library.building === choice.set} onChange={change} onClose={() => setPicking(false)} opener={opener} />}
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
      <button type="button" className={cx(plain, css({ bg: 'face', color: 'onFace', minH: '56px', px: '6', fontSize: 'md', fontWeight: 'bold', _hover: { bg: 'face' } }))} onClick={onAll}>Practise all of them</button>
    </div>
  )
}

function CaseCube({ record, turned, rotation }: { record: AlgorithmRecord; turned: string[]; rotation: string }) {
  const style = artStyleFor(record.set) ?? 'full'
  const setupAlg = [rotation, heldSetup(record.setup), ...turned].filter(Boolean).join(' ')
  return <Cube3D setupAlg={setupAlg} mask={{ style, top: reportedSides(rotation).U }} from={record.orientations[0]?.endsWith('L') && record.set === 'F2L' ? 'left' : 'right'} />
}

function Clock({ startedAt, last, byHand, canStart, onPress }: { startedAt?: number; last?: RemoteResult; byHand: boolean; canStart: boolean; onPress: () => void }) {
  const running = startedAt !== undefined
  const now = useNow(running)
  const text = running ? seconds(Math.max(0, now - startedAt)) : last ? (last.success ? seconds(last.turnMs) : 'Missed') : '0.00'
  const look = cx(css({ fontSize: { base: '64px', md: '92px' }, lineHeight: '0.95', fontWeight: 'heavy', letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums' }), !running && last ? css({ color: last.success ? 'go' : 'stop' }) : '')
  if (byHand) return <button type="button" disabled={!canStart} aria-label={running ? 'Stop the clock' : 'Start the clock'} onClick={onPress} className={cx(look, css({ cursor: 'pointer', px: '6', borderRadius: 'control', _focusVisible: { outline: '3px solid', outlineColor: 'onBody' } }))}>{text}</button>
  return <p aria-label="Timer" className={look}>{text}</p>
}

/** What was just done, small, because the next case already asks for the eyes. */
function LastFive({ results }: { results: RemoteResult[] }) {
  const last = results.at(-1)
  if (!last) return <p className={css({ minH: '32px', display: 'grid', placeItems: 'center', fontSize: 'sm', color: 'onBodyDim' })}>The first turn starts the clock.</p>
  return (
    <p className={css({ minH: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3', fontSize: 'sm', color: 'onBodyDim', fontVariantNumeric: 'tabular-nums' })}>
      <span>Last</span>
      <CasePicture record={last.record} size={32} silent={Boolean(caseTitle(last.record.name))} />
      {caseTitle(last.record.name) && <span className={css({ color: 'onBody', fontWeight: 'semibold' })}>{caseTitle(last.record.name)}</span>}
      {results.length > 1 && <span aria-label="Times before">{results.slice(-5, -1).reverse().map((result) => (result.success ? seconds(result.turnMs) : 'missed')).join('  ')}</span>}
    </p>
  )
}

/** Further away than this, starting the case again is quicker than going back. */
const LONGEST_WAY_BACK = 5

function Algorithm({ steps, done, back }: { steps: string[]; done: number; back: string[] }) {
  if (back.length > LONGEST_WAY_BACK) return <p role="status" className={css({ fontSize: 'md', fontWeight: 'semibold' })}>Off the algorithm. Start again.</p>
  if (back.length > 0) return <p role="status" className={css({ fontSize: '22px', fontWeight: 'bold', wordSpacing: '0.15em' })}><span className={css({ fontSize: 'sm', fontWeight: 'medium', color: 'onBodyDim', mr: '2', wordSpacing: 'normal' })}>Back with</span>{back.join(' ')}</p>
  return <Moves label="Algorithm" moves={steps} done={done} size={{ base: '20px', md: '30px' }} />
}
