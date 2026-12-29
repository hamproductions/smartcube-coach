import { useMemo, useState } from 'react'
import { css } from 'styled-system/css'
import { dearestIn, sayDearest, type DearStage } from '../../coaching/costs'
import { caseRecords } from '../../coaching/run/caseRecords'
import { navigate } from '../../app/route'
import { composeSpot, type CoachData } from '../../coaching/compose'
import { drillFor, isAboutOrder } from '../../coaching/round'
import { openOtherExercise } from '../../coaching/otherExercise'
import { startRun, tellDrill, wantOrderDrill } from '../../coaching/run/savedRun'
import type { RoundView } from '../../coaching/useRound'
import { useFullTurn } from '../../device/cubeRemote'
import { repositories } from '../../storage/database'
import { reportedSides } from '../../domain/cubeHold'
import { useHoldRotation } from '../train/cases/hooks'
import { launchDrill } from '../train/launch'
import { CasePicture } from '../ui/CaseTag'
import { Marks } from '../ui/Marks'
import { primaryButton, secondaryButton } from '../ui/Page'

const otherFor = (view: RoundView) => view.weeks?.find((entry) => entry.kind === view.loss?.kind && entry.other)
const WHY_OTHER = {
  same: 'Your drill has not helped enough with this yet. Here is another exercise.',
  trying: 'You are trying another exercise for this. Keep going.',
  helped: 'The other exercise is helping with this. Keep going.',
  better: 'Keep working on this with the other exercise.'
}

const small = css({ fontSize: 'md', lineHeight: '1.35', color: 'inkVariant' })

async function drill(view: RoundView, data: Omit<CoachData, 'attempts'>) {
  if (view.isAboutRounds) return navigate({ section: 'train', detail: 'held-still' })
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

/** What to do before the first solve, then what came of it: one sentence, because the next scramble starts seconds later. */
const sentenceOf = (view: RoundView) => (view.step === 'before' && view.rule) || view.change?.text || view.headline

/**
 * The coach on the page where the solving happens. In sight without scrolling, because both hands are on the cube. It says one thing.
 * The advice, the case and the drill wait for a break (`isPaused`) or a tap on the sentence.
 */
export function RoundCoach({ view, data, listening, isPaused }: { view: RoundView; data: Omit<CoachData, 'attempts'>; listening: boolean; isPaused: boolean }) {
  const [isAsked, setIsAsked] = useState(false)
  const isOpen = isPaused || isAsked
  const sentence = sentenceOf(view)
  const dear = useMemo(() => view.step === 'solve' && view.clean && data.solves[0] ? dearestIn(data.solves[0], data.solves, data.stages) : undefined, [view, data.solves, data.stages])
  const start = () => { void drill(view, data).catch(() => undefined) }
  const good = view.weeks?.find((entry) => !entry.isOld && (entry.outcome === 'helped' || entry.outcome === 'better'))
  return (
    <section aria-label="Coach" className={css({ w: 'full', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5', textAlign: 'center' })}>
      {view.step !== 'before' && !view.isAboutRounds && (
        <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: '3', rowGap: '1' })}>
          <Marks marks={view.marks} label="without it" />
          {isOpen && view.step === 'round' && view.ao5 !== undefined && <p className={small}>These five: {(view.ao5 / 1000).toFixed(2)}{view.best && ', your best five this month'}</p>}
        </div>
      )}
      <div aria-live="polite">
        <h2 className={css({ fontSize: { base: '24px', md: 'min(30px, 5.4dvh)' }, lineHeight: '1.1', fontWeight: 'heavy', letterSpacing: '-0.03em', textWrap: 'balance' })}>
          <button type="button" aria-expanded={isOpen} onClick={() => setIsAsked((asked) => !asked)} className={css({ font: 'inherit', letterSpacing: 'inherit', cursor: 'pointer', borderRadius: 'control', _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '4px' } })}>{sentence}</button>
        </h2>
      </div>
      {isOpen && <More view={view} sentence={sentence} dear={dear} good={view.step === 'before' ? good?.text : undefined} listening={listening} onStart={start} />}
    </section>
  )
}

/** Everything that can wait: why, what to do about it, and the way to a drill. */
function More({ view, sentence, dear, good, listening, onStart }: { view: RoundView; sentence: string; dear?: DearStage; good?: string; listening: boolean; onStart(): void }) {
  const switched = otherFor(view)
  const instead = switched?.other
  const isBack = view.weeks?.some((entry) => entry.kind === view.loss?.kind && entry.outcome === 'same' && !entry.other)
  return (
    <>
      {good && <p className={small}>{good}</p>}
      {view.headline !== sentence && <p className={css({ fontSize: 'lg', fontWeight: 'semibold' })}>{view.headline}</p>}
      {!dear && view.cue !== sentence && <p className={small}>{view.cue}</p>}
      {dear && <DearCase dear={dear} />}
      {view.step === 'solve' && !view.clean && (view.loss || view.isAboutRounds) && <button type="button" className={secondaryButton} onClick={onStart}>Train that</button>}
      {view.step === 'round' && switched && <p className={small}>{WHY_OTHER[switched.outcome]}</p>}
      {view.step === 'round' && isBack && <p className={small}>The other exercise has not helped either. Back to the drill.</p>}
      {view.step === 'round' && view.loss && (
        <div className={css({ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3' })}>
          <button type="button" className={primaryButton} onClick={onStart}>{instead ? `Open ${instead.name}` : 'Drill that now'}</button>
          {listening && <span className={css({ maxW: '17ch', fontSize: 'sm', lineHeight: '1.3', color: 'inkVariant', textAlign: 'left' })}>Or turn the right side four times.</span>}
        </div>
      )}
    </>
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
