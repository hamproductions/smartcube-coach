import { useEffect, useMemo, useRef, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { composeSession, type SessionPlan } from '../../coaching/compose'
import { importLocalHistory, readHistoryReceipt } from '../../coaching/history/importHistory'
import { caseRecords } from '../../coaching/run/caseRecords'
import { dropRun, isPaused, isResumable, readRun, sessionDoneToday, startRun, type SavedRun } from '../../coaching/run/savedRun'
import { skillProgress } from '../../coaching/skills'
import { caseBoard, casesWaiting, openingLine, practiceWeek } from '../../coaching/today'
import { caseLabel, sentence } from '../../coaching/caseNames'
import { useCoachData } from '../../coaching/useCoachData'
import { navigate, routeHref } from '../../app/route'
import { subscribeResolvedMoves } from '../../device/CubeConnection'
import type { AlgorithmRecord } from '../../domain/models'
import { repositories } from '../../storage/database'
import { Section, pageFrame, primaryRaw, secondaryButton } from '../ui/Page'
import { HistoryImport } from './HistoryImport'
import { BlockRow, CasePicture, CaseTile, Ladder, NO_BLUETOOTH, PracticeWeek, useConnectCube } from './pieces'

const bigPrimary = css(primaryRaw, { minH: '56px', px: '7', fontSize: 'md' })
const WAITING_SHOWN = 8

export function CoachHome() {
  const { data, error, refresh } = useCoachData()
  const [stored, setStored] = useState<AlgorithmRecord[]>([])
  const [resume, setResume] = useState<SavedRun>()
  const [doneToday, setDoneToday] = useState(false)
  const [history, setHistory] = useState<'checking' | 'reading' | 'missing' | 'ready'>('checking')
  const cube = useConnectCube()

  useEffect(() => {
    let cancelled = false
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
  const records = useMemo(() => caseRecords([
    ...[...(short?.blocks ?? []), ...(resume?.plan.blocks ?? [])].flatMap((block) => (block.kind === 'cases' ? block.caseIds : [])),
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
    return subscribeResolvedMoves(() => {
      if (started.current) return
      started.current = true
      if (resume) navigate({ section: 'coach', detail: 'session' })
      else void startRun(short)
    })
  }, [short, turnStarts, resume])

  if (error) return <div className={pageFrame}><p role="alert" className={css({ color: 'error' })}>{error}. The coach needs local storage to keep your practice.</p></div>
  if (!data || !short || !full || history === 'checking' || history === 'reading') {
    return <div className={pageFrame}><h1 className={css({ srOnly: true })}>Coach</h1><p role="status" className={css({ color: 'inkVariant' })}>{history === 'reading' ? 'Reading your solves. This happens once.' : 'Getting today ready.'}</p></div>
  }

  const shown = resume?.plan ?? short
  const at = resume?.progress
  const prefix = cube.connected || !cube.supported ? '' : 'Connect and '
  const verb = (text: string) => prefix ? `${prefix}${text}` : sentence(text)

  return (
    <div className={pageFrame}>
      <header className={css({ display: 'grid', gridTemplateColumns: { base: '1fr', lg: 'minmax(0, 1fr) auto' }, alignItems: 'end', columnGap: '12', rowGap: '8', pt: { md: '6' } })}>
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '4', minW: '0' })}>
          <p className={css({ color: 'inkVariant', fontSize: 'md' })}>{resume ? 'You stopped partway today.' : openingLine(data, doneToday)}</p>
          <h1 className={css({ fontSize: { base: '34px', md: '52px' }, lineHeight: '1.05', fontWeight: 'semibold', letterSpacing: '-0.03em', textWrap: 'balance' })}>{resume ? 'Finish what you started' : short.headline}</h1>
          <p className={css({ fontSize: 'md', lineHeight: '1.55', maxW: '58ch' })}>{resume ? resume.plan.blocks[resume.progress!.blockIndex]?.rule : short.blocks[0].rule}</p>
          <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '3', pt: '2' })}>
            {resume ? (
              <>
                <button type="button" className={bigPrimary} disabled={cube.connecting} onClick={() => void carryOn()}>{verb('carry on')}</button>
                <button type="button" className={secondaryButton} onClick={() => { void dropRun().then(() => setResume(undefined)) }}>Start fresh</button>
              </>
            ) : (
              <>
                <button type="button" className={bigPrimary} disabled={cube.connecting} onClick={() => void begin(short)}>{verb(`start, ${short.minutes} minutes`)}</button>
                <button type="button" className={cx(secondaryButton, css({ minH: '56px' }))} disabled={cube.connecting} onClick={() => void begin(full)}>{`Long one, ${full.minutes} minutes`}</button>
              </>
            )}
          </div>
          <p role="status" className={css({ fontSize: 'sm', color: 'inkVariant' })}>
            {!cube.supported ? NO_BLUETOOTH
              : cube.connected ? (turnStarts ? 'Your cube is connected. Hold it solved and start turning.' : 'Your cube is connected.')
                : cube.status !== 'No cube connected' ? `${cube.status.replace(/\.$/, '')}. Solve the cube before you connect.` : 'Have the cube solved in your hands. After this you never touch the keyboard.'}
          </p>
        </div>
        <PracticeWeek days={practiceWeek(data.attempts)} />
      </header>

      <Section id="coach-session" title="In this session">
        <ol className={css({ listStyle: 'none', p: '0', m: '0', borderBottomWidth: '1px', borderColor: 'floating' })}>
          {shown.blocks.map((block, index) => <BlockRow key={block.id} block={block} records={records} done={at && (index < at.blockIndex ? block.reps : index === at.blockIndex ? at.rep : 0)} />)}
        </ol>
      </Section>

      <Section id="coach-steps" title="Where you are" description="Each step is one habit. The cube decides when you move up.">
        <div className={css({ display: 'grid', gap: '8', gridTemplateColumns: { base: '1fr', md: 'repeat(2, minmax(0, 1fr))' } })}>
          <Ladder title="No stops between pairs" progress={skillProgress('flow', data.attempts)} />
          <Ladder title="Cross in one go" progress={skillProgress('cross', data.attempts)} />
        </div>
      </Section>

      {board.length > 0 && (
        <Section id="coach-cases" title="Cases you are fixing" description="A case closes after it holds together on three different days.">
          <ul className={css({ listStyle: 'none', p: '0', m: '0', display: 'grid', gap: '5', gridTemplateColumns: { base: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } })}>
            {board.map((entry) => <CaseTile key={entry.caseId} entry={entry} record={records.get(entry.caseId)} />)}
          </ul>
        </Section>
      )}

      {waiting.length > 0 && (
        <Section id="coach-waiting" title="Coming up" description={history === 'ready' ? 'The cases that cost you the most in your own solves, worst first.' : 'From the last review of your solves.'}>
          <ul className={css({ listStyle: 'none', p: '0', m: '0', display: 'grid', gap: '5', gridTemplateColumns: { base: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))', lg: 'repeat(8, minmax(0, 1fr))' } })}>
            {waiting.map((leak) => (
              <li key={leak.caseId} className={css({ display: 'flex', flexDirection: 'column', gap: '2', fontSize: 'sm', color: 'inkVariant' })}>
                <CasePicture record={records.get(leak.caseId)} size={64} />
                {sentence(caseLabel(leak.caseId, leak.name))}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {history === 'missing' && <HistoryImport onImported={() => { setHistory('ready'); void refresh() }} />}

      <p className={css({ fontSize: 'sm', color: 'inkVariant' })}>
        Want one drill on its own? <a href={routeHref({ section: 'train', detail: 'plan' })} className={css({ color: 'ink', textDecoration: 'underline', textUnderlineOffset: '3px' })}>Pick from the drill list</a>
      </p>
    </div>
  )
}
