import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { useStepAside } from '../../../app/stepAside'
import { caseRecords } from '../../../coaching/run/caseRecords'
import { clearPlanHandoff, readPlanHandoff } from '../../../coaching/handoff'
import { useTurning } from '../../../device/cubeRemote'
import { useCubeInUse } from '../../../device/restingCube'
import { artStyleFor } from '../../../domain/caseArt'
import { reportedSides } from '../../../domain/cubeHold'
import { heldSetup } from '../../../domain/heldSetup'
import type { AlgorithmRecord, TrainerAttempt } from '../../../domain/models'
import { CubeAway, useConnectAction } from '../../shell/CubeStatus'
import { Cube3D, type Lean } from '../../solve/Cube3D'
import { CasePicture } from '../../ui/CaseTag'
import { BluetoothIcon, Icon, IC } from '../../ui/Icon'
import { useYours } from './useYours'
import { useSwipe } from '../../ui/useSwipe'
import { seconds, useCaseLibrary, useHoldRotation, useKeys, usePuzzle, useRemembered } from '../cases/hooks'
import type { CaseSet } from '../cases/catalogue'
import { RecognizeSession } from '../cases/RecognizeSession'
import { CaseSheet } from './CaseSheet'
import { CHOICE_KEY, FIRST_CHOICE, WAYS, chosenCases, wayOf, type Choice, type Way } from './choice'
import { connect as connectKey, main } from './look'
import { Algorithm, Clock, Line, NoStorage, page, small, step, usePractising } from './parts'
import { savedResults, savedRuns, withFresh, type RemoteResult } from './savedResults'
import { TrainShelf } from './TrainShelf'
import { useLean } from './useLean'
import { usePractised } from './usePractised'
import { useRemoteCases, type RunInHand } from './useRemoteCases'

const NONE: AlgorithmRecord[] = []

/** A case on the screen, and the cube in the hands to turn it with. Nothing asks what state that cube is in. */
export function RemoteTrainer({ wanted, isForYours = false, isCovered = false }: { wanted?: CaseSet; isForYours?: boolean; isCovered?: boolean } = {}) {
  const [choice, remember, ready] = useRemembered<Choice>(CHOICE_KEY, FIRST_CHOICE)
  const library = useCaseLibrary(ready ? choice.set : undefined)
  const puzzle = usePuzzle()
  const rotation = useHoldRotation()
  const { link, connect } = useConnectAction()
  const [picking, setPicking] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const [given, setGiven] = useState<string[]>()
  const [givenWay, setGivenWay] = useState<Way | undefined>(isCovered ? 'covered' : undefined)
  /** A choice made here counts for more than what the visit began with. */
  const [hasChosen, setHasChosen] = useState(false)
  const [onlyYours, setOnlyYours] = useState<string[]>([])

  usePractised('cases')
  usePractising()

  useEffect(() => {
    if (ready && wanted) remember((current) => current.set === wanted ? {} : { set: wanted, subset: 'All', learning: 'All' })
  }, [ready, wanted, remember])

  useEffect(() => { if (ready && isForYours) remember({ yours: true }) }, [ready, isForYours, remember])

  const [isHandedOver] = useState(() => Boolean(readPlanHandoff('cases')?.caseIds?.length))
  useEffect(() => {
    if (!library.loaded || !ready) return
    const handoff = readPlanHandoff('cases')
    if (!handoff?.caseIds?.length || !caseRecords(handoff.caseIds, library.algorithms).size) return
    clearPlanHandoff()
    setGiven(handoff.caseIds)
    setGivenWay(handoff.way)
  }, [library.loaded, library.algorithms, ready])

  const isTouched = useRef(false)
  const yours = useYours(library.algorithms, () => !isTouched.current)
  /** Whoever comes for a set or for certain cases gets those. Everyone else meets their own dearest ones. */
  const cameForOthers = !hasChosen && (Boolean(wanted) || isHandedOver)
  const isYours = !cameForOthers && !given && choice.yours !== false && Boolean(yours?.records.length)
  const isSettled = ready && library.loaded && (yours !== undefined || cameForOthers || choice.yours === false)
  const shownChoice = useMemo(() => given ? { ...choice, picked: { ...choice.picked, [choice.set]: given } } : choice, [choice, given])
  const chosen = useMemo(() => {
    const records = isYours ? yours!.records : given ? [...caseRecords(given, library.algorithms).values()] : undefined
    if (!records) return chosenCases(shownChoice, library.algorithms)
    const { inSet, ...rest } = chosenCases(shownChoice, library.algorithms)
    const all = isYours ? records : [...inSet, ...records.filter((record) => !inSet.some((entry) => entry.id === record.id))]
    const marked = isYours ? records.filter((record) => onlyYours.includes(record.id)) : records
    return { ...rest, inSet: all, cases: isYours ? records : rest.cases, byHand: marked, pool: marked.length ? marked : records }
  }, [shownChoice, library.algorithms, isYours, yours, given, onlyYours])
  const pool = useSteadyPool(isSettled ? chosen.pool : NONE, chosen.inSet, `${isSettled} ${isYours ? yours!.records.map((record) => record.id).join() : ''} ${onlyYours.join()} ${JSON.stringify([shownChoice.set, shownChoice.subset, shownChoice.learning, shownChoice.picked[shownChoice.set]])} ${chosen.inSet.length}`)

  const record = useCallback(async (attempt: TrainerAttempt, updated: AlgorithmRecord) => {
    await library.saveAttempt(attempt)
    await library.saveAlgorithms([updated])
  }, [library.saveAttempt, library.saveAlgorithms])

  const takeBack = useCallback(async (id: string, before: AlgorithmRecord) => {
    await library.removeAttempt(id)
    await library.saveAlgorithms([before])
  }, [library.removeAttempt, library.saveAlgorithms])

  const canBeNamed = !pool.some((record) => record.set === 'F2L')
  const askedWay = givenWay ?? wayOf(choice)
  const way = askedWay === 'name' && !canBeNamed ? 'drill' : askedWay
  const saved = useMemo(() => savedResults(library.attempts, chosen.inSet), [library.attempts, chosen.inSet])
  const runs = useMemo(() => savedRuns(library.attempts, new Set(chosen.inSet.map((entry) => entry.id))), [library.attempts, chosen.inSet])
  const [removed, setRemoved] = useState<Set<string>>(new Set())
  const [peeked, setPeeked] = useState<string>()
  const { pose, lean, isLive, upright, atOnce } = useLean(rotation, choice.gyro !== false)
  const isAsking = way === 'name'
  const isShown = useCallback((caseId: string) => way === 'learn' || peeked === caseId, [way, peeked])
  const run = useRemoteCases({ puzzle, rotation, pose, pool, attempts: library.attempts, history: saved, order: choice.order, failedFirst: choice.failedFirst, isRun: way === 'run', isCovered: way === 'covered', onOut: setPeeked, algorithmShown: isShown, active: !picking && !isOpen && !isAsking, onShown: atOnce, onRecord: record, onTakeBack: takeBack })
  const results = useMemo(() => withFresh(saved, run.results.filter((result) => chosen.inSet.some((entry) => entry.id === result.record.id)), removed), [saved, run.results, chosen.inSet, removed])
  const everything = useMemo(() => isOpen ? withFresh(savedResults(library.attempts, library.algorithms), run.results, removed) : [], [isOpen, library.attempts, library.algorithms, run.results, removed])
  isTouched.current ||= run.startedAt !== undefined || run.results.length > 0 || run.run?.startedAt !== undefined || picking || isOpen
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
  }, !picking && !isOpen && !isAsking)

  const last = results.at(-1)
  const [closed, setClosed] = useState<string>()
  const swipe = useSwipe((to) => run.go(to))
  const closing = useSwipe(() => { if (last) setClosed(last.id) })
  useCubeInUse(run.startedAt !== undefined || (run.run?.startedAt !== undefined && run.run.endedAt === undefined))
  useStepAside(useTurning(cube && !isAsking), true)

  if (library.error && !library.loaded) return <NoStorage reason={library.error} />

  const change = (patch: Partial<Choice>) => {
    const isAnotherChoice = ['set', 'subset', 'learning', 'picked', 'yours'].some((key) => key in patch)
    if (isAnotherChoice) {
      setGiven(undefined)
      setGivenWay(undefined)
      setOnlyYours([])
      setHasChosen(true)
    }
    remember({ ...(isAnotherChoice ? { yours: false, ...(givenWay === 'covered' ? { way: givenWay } : {}) } : {}), ...patch })
  }
  const practise = (caseIds: string[], set: CaseSet) => {
    setIsOpen(false)
    change({ set, ...(set === choice.set ? {} : { subset: 'All', learning: 'All' }), picked: { ...choice.picked, [set]: caseIds }, ...(way === 'name' ? { way: 'drill' } : {}) })
  }
  const isEmpty = isSettled && library.building !== choice.set && !pool.length
  const count = chosen.byHand.length ? `${pool.length} picked` : `all ${pool.length}`
  const isOver = run.run?.endedAt !== undefined
  const line = [`${isYours ? 'Costs you most' : choice.set}${chosen.byHand.length ? `, ${pool.length} picked` : ''}`, WAYS.find((entry) => entry.way === way)!.label, run.run?.startedAt !== undefined && !isOver ? `${Math.min(run.run.results.length + 1, run.run.cases)} of ${run.run.cases}` : ''].filter(Boolean).join('  ·  ')
  const isAlgorithmShown = Boolean(remote && isShown(remote.record.id))
  const lookCloser = () => {
    if (isLive) upright()
    if (way !== 'learn') peek()
  }
  return (
    <div className={page}>
      <h1 className={css({ srOnly: true })}>Train</h1>
      <div className={css({ w: 'full', maxW: '960px', flex: '1', minH: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', px: { base: '3', md: '8' }, pt: { base: '4', md: '7' }, pb: '1' })}>
        {isAsking && library.loaded && pool.length > 0 ? (
          <RecognizeSession key={choice.set} pool={pool} available={chosen.inSet} attempts={library.attempts} rotation={rotation} onRecord={record} />
        ) : (
          <>
            <div className={css({ minH: { base: '72px', md: '88px' }, w: 'full', display: 'grid', placeItems: 'center', textAlign: 'center' })}>
              {isAlgorithmShown && remote && <Algorithm steps={remote.steps} done={remote.done} back={remote.turns ? remote.wayBack : []} />}
            </div>
            <div {...swipe} className={css({ flex: '1 1 200px', w: 'full', minH: '130px', containerType: 'size', display: 'grid', placeItems: 'center', touchAction: 'pan-y' })}>
              {isOver && run.run ? <RunOver run={run.run} /> : isEmpty
                ? <NothingLeft choice={choice} onAll={() => change({ subset: 'All', learning: 'All', picked: { ...choice.picked, [choice.set]: [] } })} />
                : (
                    <button type="button" aria-label={way === 'learn' ? 'The case' : 'Case. Show its algorithm'} aria-pressed={isAlgorithmShown} onClick={lookCloser} className={css({ display: 'block', w: 'min(100cqw, 100cqh)', aspectRatio: '1', maxW: '680px', borderRadius: 'card', cursor: 'pointer', _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' } })}>
                      {remote && pool.length > 0 && <CaseCube record={remote.record} turned={isLive ? remote.turned : remote.shown} rotation={rotation} lean={lean} isCovered={run.isHidden} />}
                    </button>
                  )}
            </div>

            <div className={css({ flexShrink: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3', textAlign: 'center' })}>
              <div {...closing} className={css({ position: 'relative', px: '12', touchAction: 'pan-y' })}>
                <Clock startedAt={run.run ? run.run.startedAt : run.startedAt} endedAt={run.run?.endedAt} last={run.run || !last || last.id === closed ? undefined : { ...last, turnMs: onClock(last) }} byHand={!cube} canStart={Boolean(remote) || isOver} onPress={run.press} />
                {last?.isBest && last.id !== closed && !run.run && run.startedAt === undefined && <strong className={css({ position: 'absolute', top: 'full', left: '0', right: '0', fontSize: 'sm', lineHeight: '1.2', color: 'go' })}>Your best</strong>}
                {last && last.id !== closed && !run.run && run.startedAt === undefined && <button type="button" aria-label="Dismiss the time" onClick={() => setClosed(last.id)} className={cx(step, css({ position: 'absolute', top: '0', right: '0' }))}><Icon d="M6 6l12 12M18 6L6 18" size={16} strokeWidth={2.4} /></button>}
              </div>
              {run.error && <p role="alert" className={css({ fontSize: 'sm', color: 'stop' })}>{run.error}</p>}
              {isOver && run.run && <p className={small}>{run.run.results.filter((result) => result.success).length} of {run.run.cases} solved. {cube ? 'Any turn starts the next one.' : 'Tap the time for the next one.'}</p>}
              {cube && !isOver && !results.length && way !== 'covered' && <p className={small}>Do the algorithm. Turn any side four times for the next case.</p>}
              {way === 'covered' && <p role="status" className={cx(small, css({ minH: '1.4em' }))}>{run.isHidden ? '' : run.isOut ? 'You have reached the end of your plan. Finish the case, or turn any side anticlockwise four times to start again.' : !run.results.length ? 'Recognise the case, then solve it. Your first turn hides it.' : last?.success && last.isCovered && last.lookMs !== undefined && last.id !== closed ? `Look ${seconds(last.lookMs)}, turn ${seconds(last.turnMs)}` : ''}</p>}
              {!cube && (
                <div className={css({ display: 'flex', alignItems: 'center', gap: '2' })}>
                  <button type="button" aria-label="Again" disabled={isOver} className={step} onClick={() => run.go('again')}><Icon d={IC.back} size={22} strokeWidth={2.4} /></button>
                  {!link.isComingBack && <button type="button" onClick={() => void connect()} disabled={link.connecting} className={connectKey}><BluetoothIcon size={16} />{link.connecting ? 'Connecting' : 'Connect cube'}</button>}
                  <button type="button" aria-label={run.run ? 'Skip' : 'Next'} disabled={isOver} className={step} onClick={() => run.go('next')}><Icon d="M9 6l6 6-6 6" size={22} strokeWidth={2.4} /></button>
                </div>
              )}
              {!cube && <p className={small}><CubeAway /></p>}
            </div>
          </>
        )}
        <Line ref={opener} disabled={!library.loaded} onClick={() => setIsOpen(true)}>{isSettled ? line : 'Loading'}</Line>
      </div>
      {isOpen && <TrainShelf set={isYours ? pool[0]?.set as CaseSet ?? choice.set : choice.set} isYours={isYours} canBeNamed={canBeNamed} way={way} count={count} results={everything} runs={runs} onWay={(next) => { setGivenWay(undefined); remember({ way: next }); setIsOpen(false) }} onCases={() => { setIsOpen(false); setPicking(true) }} onPractise={practise} onRemove={remove} onClose={() => setIsOpen(false)} />}
      {picking && <CaseSheet choice={shownChoice} yours={isYours ? yours : undefined} canBeYours={Boolean(yours?.records.length)} onPick={(ids) => isYours ? setOnlyYours(ids) : change({ picked: { ...choice.picked, [choice.set]: ids } })} chosen={chosen} building={library.building === choice.set} onChange={change} onClose={() => setPicking(false)} opener={opener} />}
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

/** What the clock showed: under the cover the look is part of it. */
const onClock = ({ turnMs, lookMs = 0, isCovered }: RemoteResult) => turnMs + (isCovered ? lookMs : 0)

function CaseCube({ record, turned, rotation, lean, isCovered }: { record: AlgorithmRecord; turned: string[]; rotation: string; lean: Lean; isCovered: boolean }) {
  const style = isCovered ? 'covered' : artStyleFor(record.set) ?? 'full'
  const setupAlg = [rotation, heldSetup(record.setup), ...turned].filter(Boolean).join(' ')
  return <Cube3D setupAlg={setupAlg} lean={lean} mask={{ style, top: reportedSides(rotation).U }} from={record.orientations[0]?.endsWith('L') && record.set === 'F2L' ? 'left' : 'right'} />
}

/** What a run was made of, the longest first. */
function RunOver({ run }: { run: RunInHand }) {
  const slowest = [...run.results].sort((a, b) => Number(a.success) - Number(b.success) || b.turnMs + (b.lookMs ?? 0) - a.turnMs - (a.lookMs ?? 0))
  return (
    <ol aria-label="Cases in this run, slowest first" className={css({ listStyle: 'none', m: '0', p: '0', w: 'full', h: 'full', overflowY: 'auto', display: 'grid', alignContent: 'start', gap: '1.5', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))' })}>
      {slowest.map((result) => (
        <li key={result.id} className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1', py: '2', borderRadius: 'sticker', bg: 'key', fontSize: 'sm', fontVariantNumeric: 'tabular-nums' })}>
          <CasePicture record={result.record} size={64} />
          <strong className={result.success ? '' : css({ color: 'stop' })}>{result.success ? seconds(result.turnMs + (result.lookMs ?? 0)) : 'Missed'}</strong>
        </li>
      ))}
    </ol>
  )
}
