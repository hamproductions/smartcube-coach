import { useEffect, useMemo, useRef, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { pickDemo } from '../../coaching/demo'
import { readRoad } from '../../coaching/road'
import { composeSession, type SessionPlan } from '../../coaching/compose'
import { importLocalHistory, readHistoryReceipt } from '../../coaching/history/importHistory'
import { caseRecords } from '../../coaching/run/caseRecords'
import { dropRun, isPaused, isResumable, readRun, sessionDoneToday, startRun, type SavedRun } from '../../coaching/run/savedRun'
import { skillProgress } from '../../coaching/skills'
import { caseBoard, casesWaiting, openingLine, practiceWeek } from '../../coaching/today'
import { caseLabel, sentence } from '../../coaching/caseNames'
import { useCoachData } from '../../coaching/useCoachData'
import { openOtherExercise, readOtherExercise, useOtherVerdicts } from '../../coaching/otherExercise'
import { readWeeks, type OtherExercise } from '../../coaching/weeks'
import { caseHref, navigate, routeHref } from '../../app/route'
import { subscribeResolvedMoves } from '../../device/CubeConnection'
import { reportedSides } from '../../domain/cubeHold'
import type { AlgorithmRecord } from '../../domain/models'
import { repositories } from '../../storage/database'
import { useHoldRotation } from '../train/cases/hooks'
import { Cube3D } from '../solve/Cube3D'
import { Band, Section, bandPrimaryRaw, bandSecondaryRaw, pageFrame, secondaryButton } from '../ui/Page'
import { HistoryImport } from './HistoryImport'
import { CasePicture } from '../ui/CaseTag'
import { BlockTile, CaseTile, Ladder, NO_BLUETOOTH, PracticeWeek, caseLink, tile, tray, useConnectCube } from './pieces'
import { Road } from './Road'
import { SolveDemo } from './SolveDemo'
import { useLiveCube } from './useLiveCube'

const bigPrimary = css(bandPrimaryRaw, { minH: '64px', px: '8', fontSize: 'lg', textWrap: 'balance' })
const bigSecondary = css(bandSecondaryRaw, { minH: '64px', px: '6' })
const WAITING_SHOWN = 8

export function CoachHome() {
  const { data, error, refresh } = useCoachData()
  const [others, setOthers] = useState<OtherExercise>()
  const [stored, setStored] = useState<AlgorithmRecord[]>([])
  const [resume, setResume] = useState<SavedRun>()
  const [doneToday, setDoneToday] = useState(false)
  const [history, setHistory] = useState<'checking' | 'reading' | 'missing' | 'ready'>('checking')
  const cube = useConnectCube()
  const rotation = useHoldRotation()
  const live = useLiveCube(cube.connected)

  useEffect(() => {
    let cancelled = false
    void readOtherExercise().then((opened) => { if (!cancelled) setOthers(opened) }).catch(() => { if (!cancelled) setOthers({}) })
    void repositories.algorithms.all().then((records) => { if (!cancelled) setStored(records) }).catch(() => undefined)
    void Promise.all([readRun('session'), sessionDoneToday()]).then(([run, done]) => {
      if (cancelled) return
      if (isResumable(run)) setResume(run)
      setDoneToday(done)
    }).catch(() => undefined)
    void (async () => {
      if (await readHistoryReceipt()) return 'ready' as const
      if (!cancelled) setHistory('reading')
      const receipt = await importLocalHistory()
      if (receipt) await refresh()
      return receipt ? 'ready' as const : 'missing' as const
    })().catch(() => 'missing' as const).then((next) => { if (!cancelled) setHistory(next) })
    return () => { cancelled = true }
  }, [refresh])

  const short = useMemo(() => data && composeSession(data, 'short'), [data])
  const full = useMemo(() => data && composeSession(data, 'full'), [data])
  const board = useMemo(() => (data ? caseBoard(data) : []), [data])
  const waiting = useMemo(() => (data ? casesWaiting(data).slice(0, WAITING_SHOWN) : []), [data])
  const weeks = useMemo(() => (data && others ? readWeeks(data.solves, data.stages, data.attempts, others) : []), [data, others])
  useOtherVerdicts(weeks)
  const shownWeeks = weeks.filter((entry) => !entry.isOld)
  const road = useMemo(() => data && readRoad(data.solves), [data])
  const demo = useMemo(() => data && short && pickDemo(data, short.focus), [data, short])
  const records = useMemo(() => caseRecords([
    ...[...(short?.blocks ?? []), ...(resume?.plan.blocks ?? [])].flatMap((block) => ('caseIds' in block ? block.caseIds : [])),
    ...board.map((entry) => entry.caseId), ...waiting.map((leak) => leak.caseId)
  ], stored), [short, resume, board, waiting, stored])

  const begin = async (plan: SessionPlan) => {
    if (!cube.connected && cube.supported && !(await cube.connect())) return
    await startRun(plan)
  }
  const carryOn = async () => {
    if (!cube.connected && cube.supported && !(await cube.connect())) return
    navigate({ section: 'coach', detail: 'session' })
  }

  const started = useRef(false)
  const turnStarts = Boolean(short && cube.connected && (resume || !doneToday) && !isPaused() && (history === 'ready' || history === 'missing'))
  useEffect(() => {
    if (!short || !turnStarts) return
    const bottom = reportedSides(rotation).D
    return subscribeResolvedMoves(({ move }) => {
      // Four of these say that the cube is solved.
      if (started.current || move[0] === 'D' || move[0] === bottom) return
      started.current = true
      if (resume) navigate({ section: 'coach', detail: 'session' })
      else void startRun(short)
    })
  }, [short, turnStarts, resume, rotation])

  if (error) return <div className={pageFrame}><p role="alert" className={css({ color: 'error' })}>{error}. The coach needs local storage to keep your practice.</p></div>
  if (!data || !short || !full || history === 'checking' || history === 'reading') {
    return (
      <div className={css({ flex: '1', display: 'grid', placeItems: 'center', bg: 'face', color: 'onFace' })}>
        <h1 className={css({ srOnly: true })}>Coach</h1>
        <p role="status" className={css({ fontSize: 'xl', fontWeight: 'bold' })}>{history === 'reading' ? 'Reading your solves. This happens once.' : 'Getting today ready.'}</p>
      </div>
    )
  }

  const shown = resume?.plan ?? short
  const at = resume?.progress
  const prefix = cube.connected || !cube.supported ? '' : 'Connect and '
  const verb = (text: string) => prefix ? `${prefix}${text}` : sentence(text)

  return (
    <div className={pageFrame}>
      <Band>
        <header className={css({ display: 'grid', gridTemplateColumns: { base: '1fr', lg: 'minmax(0, 1fr) minmax(0, 30rem)' }, alignItems: 'center', columnGap: '10', rowGap: '8', py: { base: '7', md: '10' }, minH: { lg: 'min(78dvh, 680px)' } })}>
          <div className={css({ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '5', minW: '0' })}>
            <p className={css({ fontSize: { base: 'md', md: 'lg' }, fontWeight: 'semibold' })}>{resume ? 'You stopped partway today.' : openingLine(data, doneToday)}</p>
            <h1 className={css({ fontSize: { base: '44px', md: 'clamp(56px, 6vw, 88px)' }, lineHeight: '0.95', fontWeight: 'heavy', letterSpacing: '-0.04em', textWrap: 'balance' })}>{resume ? 'Finish what you started' : short.headline}</h1>
            <p className={css({ fontSize: { base: 'md', md: 'lg' }, lineHeight: '1.45', maxW: '36ch' })}>{resume ? resume.plan.blocks[resume.progress!.blockIndex]?.rule : short.blocks[0].rule}</p>
            <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '3', pt: '1' })}>
              {resume ? (
                <>
                  <button type="button" className={bigPrimary} disabled={cube.connecting} onClick={() => void carryOn()}>{verb('carry on')}</button>
                  <button type="button" className={bigSecondary} onClick={() => { void dropRun().then(() => setResume(undefined)) }}>Start fresh</button>
                </>
              ) : (
                <>
                  <button type="button" className={bigPrimary} disabled={cube.connecting} onClick={() => void begin(short)}>{verb(`start, ${short.minutes} minutes`)}</button>
                  <button type="button" className={bigSecondary} disabled={cube.connecting} onClick={() => void begin(full)}>{`Long one, ${full.minutes} minutes`}</button>
                </>
              )}
            </div>
            <p role="status" className={css({ fontSize: { base: 'sm', md: 'md' }, fontWeight: 'medium', maxW: '44ch' })}>
              {!cube.supported ? NO_BLUETOOTH
                : cube.connected ? (turnStarts ? 'Start turning.' : 'Your cube is connected.')
                  : cube.status !== 'No cube connected' ? `${cube.status.replace(/\.$/, '')}.` : 'Take your cube in both hands. After this you never touch the keyboard.'}
            </p>
            <PracticeWeek days={practiceWeek(data.attempts)} />
          </div>
          <div className={css({ display: 'grid', justifyItems: 'center' })}>
            {!cube.connected && demo
              ? <SolveDemo demo={demo} rotation={rotation} />
              : <div className={css({ w: { base: '240px', md: 'min(48vh, 440px)' }, aspectRatio: '1' })}><Cube3D setupAlg={live} viewRotation={rotation} /></div>}
          </div>
        </header>
      </Band>

      <Section id="coach-session" title="Today">
        <ol className={cx(tray, css({ gridTemplateColumns: { base: '1fr', md: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(auto-fit, minmax(12rem, 1fr))' } }))}>
          {shown.blocks.map((block, index) => <BlockTile key={block.id} block={block} records={records} done={at && (index < at.blockIndex ? block.reps : index === at.blockIndex ? at.rep : 0)} />)}
        </ol>
      </Section>

      {road && (
        <Section id="coach-road" title="The road to sub-10" description="Read from your last hundred solves.">
          <Road road={road} data={data} />
        </Section>
      )}

      <Section id="coach-steps" title="Two habits" description="One step at a time.">
        <div className={css({ display: 'grid', gap: '4', gridTemplateColumns: { base: '1fr', md: 'repeat(2, minmax(0, 1fr))' } })}>
          <Ladder title="No stops between pairs" progress={skillProgress('flow', data.attempts)} />
          <Ladder title="Cross in one go" progress={skillProgress('cross', data.attempts)} />
        </div>
      </Section>

      {shownWeeks.length > 0 && (
        <Section id="coach-weeks" title="What your drills did" description="Your solves since you started drilling, next to the ones before.">
          <ul className={cx(tray, css({ gridTemplateColumns: { base: '1fr', md: 'repeat(2, minmax(0, 1fr))' } }))}>
            {shownWeeks.map((entry) => (
              <li key={entry.kind} className={cx(tile, css({ p: '4', fontSize: 'md', lineHeight: '1.4', fontWeight: 'medium', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '3' }))}>
                {entry.text}
                {entry.other && <button type="button" className={secondaryButton} onClick={() => void openOtherExercise(entry.kind, entry.other!.trainer)}>{entry.outcome === 'same' ? `Try ${entry.other.name} instead` : `Open ${entry.other.name}`}</button>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {board.length > 0 && (
        <Section id="coach-cases" title="Cases you are fixing" description="A case closes after it holds together on three different days.">
          <ul className={cx(tray, css({ gridTemplateColumns: { base: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } }))}>
            {board.map((entry) => <CaseTile key={entry.caseId} entry={entry} record={records.get(entry.caseId)} />)}
          </ul>
        </Section>
      )}

      {waiting.length > 0 && (
        <Section id="coach-waiting" title="Coming up" description={history === 'ready' ? 'The cases that cost you the most in your own solves, worst first.' : 'A starting set. Import your solves and the coach picks from your own.'}>
          <ul className={cx(tray, css({ gridTemplateColumns: { base: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))', xl: 'repeat(8, minmax(0, 1fr))' } }))}>
            {waiting.map((leak) => (
              <li key={leak.caseId} className={css({ display: 'grid' })}>
                <a href={caseHref(leak.caseId)} className={cx(tile, caseLink, css({ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '3', p: '3', py: '4', fontSize: 'sm', lineHeight: '1.25', fontWeight: 'medium' }))}>
                  <CasePicture record={records.get(leak.caseId)} size={76} silent />
                  {sentence(caseLabel(leak.caseId, leak.name))}
                </a>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {history === 'missing' && <HistoryImport onImported={() => { setHistory('ready'); void refresh() }} />}

      <p className={css({ fontSize: 'md' })}>
        For one drill on its own, <a href={routeHref({ section: 'train', detail: 'plan' })} className={css({ fontWeight: 'semibold', textDecoration: 'underline', textUnderlineOffset: '4px' })}>pick from the drill list</a>.
      </p>
    </div>
  )
}
