import { useMemo } from 'react'
import { css, cx } from 'styled-system/css'
import { dearestIn, sayDearest, type DearStage } from '../../coaching/costs'
import { caseRecords } from '../../coaching/run/caseRecords'
import { navigate } from '../../app/route'
import { composeSpot, type CoachData } from '../../coaching/compose'
import { drillFor, isAboutOrder, ROUND } from '../../coaching/round'
import { openOtherExercise } from '../../coaching/otherExercise'
import { startRun, tellDrill, wantOrderDrill } from '../../coaching/run/savedRun'
import type { RoundView } from '../../coaching/useRound'
import { useFullTurn } from '../../device/cubeRemote'
import { repositories } from '../../storage/database'
import { reportedSides } from '../../domain/cubeHold'
import { useHoldRotation } from '../train/cases/hooks'
import { launchDrill } from '../train/launch'
import { CasePicture } from '../ui/CaseTag'
import { primaryButton, secondaryButton } from '../ui/Page'

const otherFor = (view: RoundView) => view.weeks?.find((entry) => entry.kind === view.loss?.kind && entry.other)
const WHY_OTHER = {
  same: 'Your drill has not helped enough with this yet. Here is another exercise.',
  trying: 'You are trying another exercise for this. On with it.',
  helped: 'The other exercise works for this. On with it.',
  better: 'On with the other exercise for this.'
}

async function drill(view: RoundView, data: Omit<CoachData, 'attempts'>) {
  if (!view.loss) return
  const reason = { kind: view.loss.kind, shown: view.loss.shown, of: view.marks.length }
  if (isAboutOrder(view.loss)) {
    await wantOrderDrill({ shown: view.loss.stuckFirst ?? view.loss.shown, of: view.marks.length })
    return navigate({ section: 'train', detail: 'pairs' })
  }
  const instead = otherFor(view)
  if (instead?.other) {
    await tellDrill(reason)
    return openOtherExercise(instead.kind, instead.other.trainer)
  }
  const attempts = await repositories.attempts.all()
  await startRun({ ...composeSpot({ ...data, attempts }, drillFor(view.loss)), reason })
}

/** The right side four times opens the drill. The page listens, because the coach itself steps aside with the first turn. */
export function useDrillByTurning(view: RoundView | undefined, data: Omit<CoachData, 'attempts'>, isListening: boolean) {
  const right = reportedSides(useHoldRotation()).R
  useFullTurn(isListening && view?.step === 'round' && view.loss !== undefined, () => { if (view) void drill(view, data).catch(() => undefined) }, '', undefined, right)
}

/** The coach on the page where the solving happens. In sight without scrolling, because both hands are on the cube. */
export function RoundCoach({ view, data, listening }: { view: RoundView; data: Omit<CoachData, 'attempts'>; listening: boolean }) {
  const dear = useMemo(() => view.step === 'solve' && view.clean && data.solves[0] ? dearestIn(data.solves[0], data.solves, data.stages) : undefined, [view, data.solves, data.stages])
  const start = () => { void drill(view, data).catch(() => undefined) }
  const switched = otherFor(view)
  const instead = switched?.other
  const isBack = view.weeks?.some((entry) => entry.kind === view.loss?.kind && entry.outcome === 'same' && !entry.other)
  const good = view.weeks?.find((entry) => !entry.isOld && (entry.outcome === 'helped' || entry.outcome === 'better'))
  const small = css({ fontSize: 'md', lineHeight: '1.35', color: 'inkVariant' })
  return (
    <section aria-label="Coach" className={css({ w: 'full', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2', textAlign: 'center' })}>
      {view.step !== 'before' && (
        <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: '3', rowGap: '1' })}>
          <Marks marks={view.marks} />
          {view.step === 'round' && view.ao5 !== undefined && <p className={small}>These five: {(view.ao5 / 1000).toFixed(2)}{view.best && ', your best five this month'}</p>}
        </div>
      )}
      {view.step === 'before' && good && <p className={small}>{good.text}</p>}
      {view.change && <p className={small}>{view.change.text}</p>}
      <div aria-live="polite" className={css({ display: 'flex', flexDirection: 'column', gap: '1' })}>
        <h2 className={css({ fontSize: { base: '24px', md: 'min(30px, 5.4dvh)' }, lineHeight: '1.1', fontWeight: 'heavy', letterSpacing: '-0.03em', textWrap: 'balance' })}>{view.headline}</h2>
        {!dear && <p className={small}>{view.cue}</p>}
      </div>
      {dear && <DearCase dear={dear} />}
      {view.step === 'solve' && !view.clean && view.loss && <button type="button" className={cx(secondaryButton, css({ mt: '1' }))} onClick={start}>Train that</button>}
      {view.step === 'round' && switched && <p className={small}>{WHY_OTHER[switched.outcome]}</p>}
      {view.step === 'round' && isBack && <p className={small}>The other exercise has not helped either. Back to the drill.</p>}
      {view.step === 'round' && view.loss && (
        <div className={css({ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3' })}>
          <button type="button" className={primaryButton} onClick={start}>{instead ? `Open ${instead.name}` : 'Drill that now'}</button>
          {listening && <span className={css({ maxW: '17ch', fontSize: 'sm', lineHeight: '1.3', color: 'inkVariant', textAlign: 'left' })}>Or turn the right side four times.</span>}
        </div>
      )}
    </section>
  )
}

/** The case that cost most in the solve just done. One tap, and it is the next thing in the hands. */
function DearCase({ dear }: { dear: DearStage }) {
  const record = caseRecords([dear.caseId], []).get(dear.caseId)
  if (!record) return null
  return (
    <button type="button" onClick={() => void launchDrill('cases', { kind: 'cases', set: dear.set, mode: 'Learn', ids: [dear.caseId] })} className={css({ mt: '1', display: 'flex', alignItems: 'center', gap: '3', minH: '64px', pl: '2', pr: '4', borderRadius: 'card', bg: 'container', fontSize: 'md', fontWeight: 'semibold', textAlign: 'left', cursor: 'pointer', _hover: { bg: 'floating' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' } })}>
      <CasePicture record={record} size={52} />
      <span>{sayDearest(dear)}<span className={css({ display: 'block', fontSize: 'sm', fontWeight: 'medium', color: 'inkVariant' })}>Cost you most. Train it</span></span>
    </button>
  )
}

function Marks({ marks }: { marks: boolean[] }) {
  return (
    <span role="img" aria-label={`${marks.filter(Boolean).length} of ${marks.length} without it`} className={css({ display: 'flex', gap: '3px', p: '3px', bg: 'body', borderRadius: '8px' })}>
      {Array.from({ length: ROUND }, (_, index) => <span key={index} className={css({ w: '4', h: '4', borderRadius: '5px', bg: marks[index] === undefined ? 'key' : marks[index] ? 'go' : 'stop' })} />)}
    </span>
  )
}
