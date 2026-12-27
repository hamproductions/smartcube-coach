import { css, cx } from 'styled-system/css'
import { composeSpot, type CoachData } from '../../coaching/compose'
import { drillFor, ROUND } from '../../coaching/round'
import { openOtherExercise } from '../../coaching/otherExercise'
import { ROUND_DRILL, startRun } from '../../coaching/run/savedRun'
import type { RoundView } from '../../coaching/useRound'
import { useFullTurn } from '../../device/cubeRemote'
import { repositories } from '../../storage/database'
import { TurnTrace } from '../coach/TurnTrace'
import { bandPrimary } from '../ui/Page'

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
  const instead = otherFor(view)
  if (instead?.other) {
    await repositories.settings.put({ key: ROUND_DRILL, value: { ...reason, at: Date.now() } })
    return openOtherExercise(instead.kind, instead.other.trainer)
  }
  const attempts = await repositories.attempts.all()
  await startRun({ ...composeSpot({ ...data, attempts }, drillFor(view.loss)), reason })
}

/** The coach on the page where the solving happens. In sight without scrolling, because both hands are on the cube. */
export function RoundCoach({ view, data, listening }: { view: RoundView; data: Omit<CoachData, 'attempts'>; listening: boolean }) {
  const start = () => { void drill(view, data).catch(() => undefined) }
  useFullTurn(listening && view.step === 'round' && view.loss !== undefined, start)
  const switched = otherFor(view)
  const instead = switched?.other
  const isBack = view.weeks?.some((entry) => entry.kind === view.loss?.kind && entry.outcome === 'same' && !entry.other)
  const good = view.weeks?.find((entry) => !entry.isOld && (entry.outcome === 'helped' || entry.outcome === 'better'))
  const calm = view.step !== 'solve'
  const bg = calm ? 'cube.d' : view.clean ? 'go' : 'stop'
  return (
    <section aria-label="Coach" className={css({ w: 'full', maxW: '46rem', borderRadius: 'card', p: { base: '3.5', md: '6' }, display: 'flex', flexDirection: 'column', gap: { base: '2.5', md: '4' }, color: 'body', '& [data-join]': { color: 'body' } }, { bg })}>
      <div className={css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '3' })}>
        <span className={css({ fontSize: 'sm', fontWeight: 'semibold' })}>
          {view.step === 'before' ? 'Today' : view.step === 'round' ? <>These five{view.ao5 !== undefined && <>: {(view.ao5 / 1000).toFixed(2)}{view.best && ', your best five this month'}</>}</> : `Solve ${view.marks.length} of ${ROUND}`}
        </span>
        {view.step !== 'before' && <Marks marks={view.marks} />}
      </div>
      {view.step === 'before' && good && <p className={css({ fontSize: 'md', lineHeight: '1.35', fontWeight: 'medium' })}>{good.text}</p>}
      {view.change && <p className={css({ fontSize: 'md', lineHeight: '1.35', fontWeight: 'medium' })}>{view.change.text}</p>}
      <div aria-live="polite" className={css({ display: 'flex', flexDirection: 'column', gap: '1' })}>
        <h2 className={css({ fontSize: { base: '22px', md: '30px' }, lineHeight: '1.05', fontWeight: 'heavy', letterSpacing: '-0.03em', textWrap: 'balance' })}>{view.headline}</h2>
        <p className={css({ fontSize: 'md', lineHeight: '1.35', fontWeight: 'medium' })}>{view.cue}</p>
      </div>
      {view.step === 'solve' && view.trace && <TurnTrace trace={view.trace} />}
      {view.step === 'round' && switched && <p className={css({ fontSize: 'md', lineHeight: '1.35', fontWeight: 'medium' })}>{WHY_OTHER[switched.outcome]}</p>}
      {view.step === 'round' && isBack && <p className={css({ fontSize: 'md', lineHeight: '1.35', fontWeight: 'medium' })}>The other exercise has not helped either. Back to the drill.</p>}
      {view.step === 'round' && view.loss && (
        <div className={css({ display: 'flex', alignItems: 'center', gap: '3' })}>
          <button type="button" className={cx(bandPrimary, css({ flexShrink: '0' }))} onClick={start}>{instead ? `Open ${instead.name}` : 'Drill that now'}</button>
          {listening && <span className={css({ fontSize: 'sm', lineHeight: '1.3', minW: '0', maxW: '24ch' })}>Or turn one side four times. To go on, just scramble.</span>}
        </div>
      )}
    </section>
  )
}

function Marks({ marks }: { marks: boolean[] }) {
  return (
    <span role="img" aria-label={`${marks.filter(Boolean).length} of ${marks.length} without it`} className={css({ display: 'flex', gap: '3px', p: '3px', bg: 'body', borderRadius: '8px' })}>
      {Array.from({ length: ROUND }, (_, index) => <span key={index} className={css({ w: '4', h: '4', borderRadius: '5px', bg: marks[index] === undefined ? 'key' : marks[index] ? 'go' : 'stop' })} />)}
    </span>
  )
}
