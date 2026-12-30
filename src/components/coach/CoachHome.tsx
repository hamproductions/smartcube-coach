import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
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
import { OneThing, Up, footKey, pageFrame, primaryRaw, secondaryButton } from '../ui/Page'
import { Later } from '../ui/Later'
import { Sheet } from '../ui/Sheet'
import { HistoryImport } from './HistoryImport'
import { CasePicture } from '../ui/CaseTag'
import { BlockPicture, BlockTile, CaseTile, Ladder, NO_BLUETOOTH, PracticeWeek, caseLink, tile, tray, useConnectCube } from './pieces'
import { Road } from './Road'
import { SolveDemo } from './SolveDemo'
import { useLiveCube } from './useLiveCube'

const bigPrimary = css(primaryRaw, { minH: '60px', px: '8', fontSize: 'lg' })
const WAITING_SHOWN = 8

export function CoachHome() {
  const { data, error, refresh } = useCoachData()
  const [others, setOthers] = useState<OtherExercise>()
  const [stored, setStored] = useState<AlgorithmRecord[]>([])
  const [resume, setResume] = useState<SavedRun>()
  const [doneToday, setDoneToday] = useState(false)
  const [history, setHistory] = useState<'checking' | 'reading' | 'missing' | 'ready'>('checking')
  const [isOpen, setIsOpen] = useState(false)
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
      <div className={css({ flex: '1', display: 'grid', placeItems: 'center', color: 'inkVariant' })}>
        <h1 className={css({ srOnly: true })}>Coach</h1>
        <p role="status" className={css({ fontSize: 'md' })}>{history === 'reading' ? 'Reading your solves. This happens once.' : 'Getting today ready.'}</p>
      </div>
    )
  }

  const shown = resume?.plan ?? short
  const at = resume?.progress
  const prefix = cube.connected || !cube.supported ? '' : 'Connect and '
  const verb = (text: string) => prefix ? `${prefix}${text}` : sentence(text)

  const minutes = (plan: SessionPlan) => `${plan.minutes} minutes`
  const say = !cube.supported ? NO_BLUETOOTH : cube.connected ? (turnStarts ? 'Start turning.' : 'Your cube is connected.') : cube.status !== 'No cube connected' ? `${cube.status.replace(/\.$/, '')}.` : ''
  return (
    <>
      <OneThing label="Coach" foot={(
        <button type="button" aria-haspopup="dialog" aria-label={`${resume ? 'Today' : minutes(short)}, everything for today`} onClick={() => setIsOpen(true)} className={footKey}>
          <span aria-hidden className={css({ display: 'flex', gap: '1.5' })}>{shown.blocks.map((block) => <BlockPicture key={block.id} block={block} records={records} size={26} only={1} />)}</span>
          {resume ? 'Today' : minutes(short)}<Up />
        </button>
      )}>
        <p className={css({ fontSize: 'md', color: 'inkVariant' })}>{resume ? 'You stopped partway today.' : openingLine(data, doneToday)}</p>
        <h1 className={css({ mt: '2', fontSize: { base: '40px', md: '64px' }, lineHeight: '1', fontWeight: 'heavy', letterSpacing: '-0.04em', textWrap: 'balance' })}>{resume ? 'Finish what you started' : short.headline}</h1>
        <p className={css({ mt: '3', fontSize: { base: 'md', md: 'lg' }, lineHeight: '1.4', maxW: '36ch', textWrap: 'balance' })}>{resume ? resume.plan.blocks[resume.progress!.blockIndex]?.rule : short.blocks[0].rule}</p>
        <div className={css({ flex: '1', w: 'full', display: 'grid', placeItems: 'center', py: '4' })}>
          {!cube.connected && demo
            ? <SolveDemo demo={demo} rotation={rotation} />
            : <div className={css({ w: 'min(40dvh, 400px)', aspectRatio: '1' })}><Cube3D setupAlg={live} viewRotation={rotation} /></div>}
        </div>
        <button type="button" className={bigPrimary} disabled={cube.connecting} onClick={() => void (resume ? carryOn() : begin(short))}>{verb(resume ? 'carry on' : 'start')}</button>
        <p role="status" className={css({ mt: '2', minH: '1.5em', fontSize: 'sm', color: 'inkVariant' })}>{say}</p>
      </OneThing>

      {isOpen && (
        <Sheet label="Today" onClose={() => setIsOpen(false)}><Later placeholder={<div className={css({ minH: '80dvh' })} />}>
          <PracticeWeek days={practiceWeek(data.attempts)} />
          <ol className={tray}>{shown.blocks.map((block, index) => <BlockTile key={block.id} block={block} records={records} done={at && (index < at.blockIndex ? block.reps : index === at.blockIndex ? at.rep : 0)} />)}</ol>
          {resume
            ? <button type="button" className={secondaryButton} onClick={() => { void dropRun().then(() => setResume(undefined)); setIsOpen(false) }}>Start fresh</button>
            : <button type="button" className={secondaryButton} disabled={cube.connecting} onClick={() => void begin(full)}>{`Long one, ${minutes(full)}`}</button>}

          {board.length > 0 && <Part title="Cases you are fixing" line="A case is done after three good days."><ul className={tray}>{board.map((entry) => <CaseTile key={entry.caseId} entry={entry} record={records.get(entry.caseId)} />)}</ul></Part>}
          {waiting.length > 0 && (
            <Part title={history === 'ready' ? 'Costs you most in your solves' : 'Coming up'}>
              <ul className={cx(tray, css({ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }))}>
                {waiting.map((leak) => <li key={leak.caseId} className={css({ display: 'grid' })}><a href={caseHref(leak.caseId)} aria-label={sentence(caseLabel(leak.caseId, leak.name))} className={cx(tile, caseLink, css({ display: 'grid', placeItems: 'center', p: '2' }))}><CasePicture record={records.get(leak.caseId)} size={62} silent /></a></li>)}
              </ul>
            </Part>
          )}
          <Part title="Two habits">
            <Ladder title="No stops between pairs" progress={skillProgress('flow', data.attempts)} />
            <Ladder title="Cross in one go" progress={skillProgress('cross', data.attempts)} />
          </Part>
          {road && <Part title="The road to sub-10"><Road road={road} data={data} /></Part>}
          {shownWeeks.length > 0 && (
            <Part title="What your drills did">
              <ul className={tray}>
                {shownWeeks.map((entry) => (
                  <li key={entry.kind} className={cx(tile, css({ fontSize: 'md', lineHeight: '1.4', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '3' }))}>
                    {entry.text}
                    {entry.other && <button type="button" className={secondaryButton} onClick={() => void openOtherExercise(entry.kind, entry.other!.trainer)}>{entry.outcome === 'same' ? `Try ${entry.other.name} instead` : `Open ${entry.other.name}`}</button>}
                  </li>
                ))}
              </ul>
            </Part>
          )}
          {history === 'missing' && <HistoryImport onImported={() => { setHistory('ready'); void refresh() }} />}
          <a href={routeHref({ section: 'stats' })} className={secondaryButton}>Stats</a>
          <a href={routeHref({ section: 'train', detail: 'plan' })} className={secondaryButton}>Pick one drill</a>
        </Later></Sheet>
      )}
    </>
  )
}

const Part = ({ title, line, children }: { title: string; line?: string; children: ReactNode }) => <section className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}><h3 className={css({ fontSize: 'md', fontWeight: 'bold' })}>{title}{line && <span className={css({ display: 'block', fontSize: 'sm', fontWeight: 'normal', color: 'inkVariant' })}>{line}</span>}</h3>{children}</section>
