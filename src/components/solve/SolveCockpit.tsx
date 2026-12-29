import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { css, cx } from 'styled-system/css'
import { CubeAway } from '../shell/CubeStatus'
import { Icon, IC } from '../ui/Icon'
import { Moves, WayBack } from '../ui/Moves'
import { Up, footKey as quiet, primaryButton } from '../ui/Page'
import { StageKey } from '../ui/StageKey'
import { useSwipe } from '../ui/useSwipe'
import { CancelKey } from './CancelKey'
import type { StageSplit } from './solveRows'
import type { InspectionView } from './useInspectionClock'

const STAGE_COLOURS = ['#ffffff', '#12b65a', '#ffd500', '#0b5bd3']

/** At rest there is the last solve and the next scramble. Then only what the hands are doing. */
export type SolveMoment = 'rest' | 'scrambling' | 'scrambled' | 'solving'

export type SolveCockpitProps = {
  moment: SolveMoment
  /** Empty while the next one is being made. */
  scramble: string
  progress?: { done: number; offTrack: boolean; undo: string[]; isAfterCancel?: boolean }
  /** Read again with every frame while the clock runs. */
  elapsed: () => string
  isRunning: boolean
  /** Counts down between the scramble and the first turn, for those who want it. */
  inspection?: InspectionView
  hasInspection: boolean
  /** The last time stays until it is closed or the next solve starts. */
  isTimeClosed: boolean
  timerRef?: Ref<HTMLDivElement>
  connected: boolean
  connecting: boolean
  /** The app is looking for a known cube, so there is nothing to press. */
  isComingBack: boolean
  splits: StageSplit[]
  /** Kind of solves and the averages, in one line. */
  line: string
  cube: ReactNode
  coach?: ReactNode
  offer?: ReactNode
  /** The coach has more to say than usual, so on a phone the split goes without its numbers. */
  isRound?: boolean
  /** The one thing to keep in mind, on screen while the solver looks at the scrambled cube. */
  reminder?: string
  /** The extras stay out of the way until they are wanted. */
  isAside: boolean
  onConnect(): void
  onCloseTime(): void
  onToggleInspection(): void
  onNewScramble(): void
  onCancel(): void
  onOpenSolve?(): void
  onOpenShelf(): void
}

const SIDEWAYS = '@media (orientation: landscape) and (min-width: 700px)'
const UPRIGHT = '@media (orientation: portrait) and (min-width: 700px)'

const INSETS = 'env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)'

/**
 * Every part has its place, so nothing moves when one of them has nothing to say. Upright the cube gets what the others leave of the
 * screen, and keeps it when the words need more: then the page grows. Sideways the cube stands beside the rest.
 */
const places = css({
  '--room': `calc(100dvh - 61px - ${INSETS})`, '--scramble': 'clamp(118px, 17dvh, 144px)', '--time': 'clamp(76px, 11.6dvh, 98px)', '--words': 'clamp(180px, calc(var(--room) * 0.54 - 183px), 240px)', '--foot': '48px', '--rest': '16px',
  flex: '1 0 auto', minH: 'full', display: 'grid', justifyItems: 'center', px: '4', pt: '3', pb: '1', transition: 'background 160ms, color 160ms',
  gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateAreas: '"scramble" "time" "cube" "words" "foot"',
  gridTemplateRows: 'var(--scramble) var(--time) minmax(max(130px, calc(var(--room) - var(--scramble) - var(--time) - var(--words) - var(--foot) - var(--rest))), 1fr) minmax(var(--words), auto) var(--foot)',
  [UPRIGHT]: { '--room': `calc(100dvh - ${INSETS})`, '--scramble': '180px', '--time': '200px', '--words': '298px', '--foot': '52px', '--rest': '28px', px: '8', pt: '6' },
  [SIDEWAYS]: { px: '6', columnGap: '6', gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 1fr)', gridTemplateAreas: '"scramble cube" "time cube" "words cube" "foot cube"', gridTemplateRows: '30dvh min(15vw, 24dvh, 200px) minmax(min-content, 1fr) 48px' }
})
const zone = css({ gridArea: 'scramble', w: 'full', maxW: '58rem', display: 'flex', flexDirection: 'column', alignItems: 'center' })
const SCRAMBLE = { base: 'min(25px, max(18px, 2.64dvh))', md: 'min(38px, 4.6dvh)' }

const digits = css({ fontSize: 'min(27vw, 12.2dvh, 105px)', fontWeight: 'heavy', lineHeight: '0.95', letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums', [UPRIGHT]: { fontSize: '200px' }, [SIDEWAYS]: { fontSize: 'min(15vw, 24dvh, 200px)' } })
const SECOND_TAP_MS = 500
const MOODS = { calm: css({ color: 'cube.u' }), soon: css({ color: 'cube.d' }), late: css({ color: 'stop' }) }

export function SolveCockpit(props: SolveCockpitProps) {
  const { moment, scramble, progress, elapsed, inspection, hasInspection, isTimeClosed, timerRef, connected, connecting, isComingBack, splits, line, cube, coach, offer, reminder, isAside, isRunning, isRound } = props
  const swipe = useSwipe(props.onCloseTime)
  const cancelledAt = useRef(Number.NEGATIVE_INFINITY)
  const cancel = () => { cancelledAt.current = performance.now(); props.onCancel() }
  /** The second tap of a double tap on Cancel would meet the switch that takes its place. */
  const isSecondTap = () => performance.now() - cancelledAt.current < SECOND_TAP_MS
  const isBlack = moment === 'scrambled' || moment === 'solving'
  const moves = scramble.trim() ? scramble.trim().split(/\s+/) : []
  // Without a cube the time is also what is held to start.
  const hasTime = isBlack || !isTimeClosed || !connected
  return (
    <section aria-label="Solve" className={cx(places, isBlack && css({ bg: 'body', color: 'onBody' }))}>
      <h1 className={css({ srOnly: true })}>Solve</h1>

      <div className={zone}>
        {!isBlack && <Moves label="Scramble" moves={moves} done={progress?.done ?? 0} offTrack={progress?.offTrack} size={SCRAMBLE} />}
      </div>

      {hasTime && (
        <div {...(isBlack ? {} : swipe)} className={css({ gridArea: 'time', zIndex: '1', position: 'relative', w: 'full', maxW: '46rem', containerType: 'inline-size', display: 'flex', justifyContent: 'center', touchAction: 'pan-y' })}>
          <div ref={timerRef} aria-label="Timer" className={cx(digits, css({ userSelect: 'none', WebkitUserSelect: 'none' }), inspection ? MOODS[inspection.mood] : moment === 'scrambled' && css({ color: 'cube.d' }))}>
            {inspection ? inspection.text : <Digits read={elapsed} isRunning={isRunning} />}
          </div>
          {!isBlack && !isTimeClosed && <button type="button" aria-label="Close the timer" onClick={props.onCloseTime} className={cx(quiet, css({ position: 'absolute', top: '0', right: '-3', px: '0' }))}><Icon d="M6 6l12 12M18 6L6 18" size={18} strokeWidth={2.4} /></button>}
        </div>
      )}

      <div className={css({ gridArea: 'cube', zIndex: '0', w: 'full', h: 'full', containerType: 'size', display: 'grid', placeItems: 'center', [SIDEWAYS]: { h: 'calc(100dvh - 32px)' } })}>
        {/* The cube fills four fifths of its square, a little below the middle. So the square may reach behind the words. */}
        <div className={css({ w: 'min(100cqw, 114cqh, 680px)', aspectRatio: '1', transform: 'translateY(-4%)', [SIDEWAYS]: { w: 'min(110cqw, 105cqh, 680px)' } })}>{cube}</div>
      </div>

      <div aria-live="polite" className={css({ gridArea: 'words', zIndex: '1', pt: '4', textAlign: 'center' })}>
        {!isBlack && progress?.isAfterCancel && <p className={css({ fontSize: { base: 'lg', md: 'xl' }, fontWeight: 'medium' })}>Scramble from here, or solve it first.</p>}
        {!isBlack && progress?.offTrack && !progress.isAfterCancel && <WayBack back={progress.undo} lost="Making a new scramble from your cube's current state." />}
      </div>

      {isBlack && (
        <div className={css({ gridArea: 'words', zIndex: '1', textAlign: 'center', pt: '3' })}>
          {inspection && <p role="status" className={css({ mb: '2', minH: '1.5em', fontSize: { base: '22px', md: 'min(30px, 5.6dvh)' }, fontWeight: 'heavy', color: inspection.mood === 'late' ? 'stop' : 'cube.d' })}>{inspection.call}</p>}
          {moment === 'scrambled' && reminder && <p className={css({ maxW: '26ch', fontSize: { base: '22px', md: 'min(30px, 5.6dvh)' }, lineHeight: '1.2', fontWeight: 'bold', textWrap: 'balance' })}>{reminder}</p>}
        </div>
      )}

      {moment === 'rest' && !progress?.isAfterCancel && (
        <div className={css({ gridArea: 'words', zIndex: '1', w: 'full', maxW: '32rem', containerType: 'inline-size', pt: '3', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: { base: '3', md: 'min(20px, 2.2dvh)' } })}>
          {!isTimeClosed && splits.length > 0 && <Split splits={splits} isBare={isRound} onOpen={props.onOpenSolve} />}
          {!connected ? (
            <div className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3' })}>
              {!isComingBack && <button type="button" onClick={props.onConnect} disabled={connecting} className={primaryButton}>{connecting ? 'Connecting' : 'Connect cube'}</button>}
              <p className={css({ lineHeight: '1.4' }, isComingBack ? { fontSize: { base: 'lg', md: 'xl' }, fontWeight: 'semibold', maxW: '26ch', textWrap: 'balance' } : { fontSize: 'sm', color: 'inkVariant' })}>
                <CubeAway otherwise={(
                  <>
                    <span className={css({ '@media (pointer: coarse)': { display: 'none' } })}>Or hold Space and let go to start by hand.</span>
                    <span className={css({ display: 'none', '@media (pointer: coarse)': { display: 'inline' } })}>Or hold the time and let go to start by hand.</span>
                  </>
                )} />
              </p>
            </div>
          ) : !isTimeClosed && (offer || coach)}
        </div>
      )}
      {/* Over all rows, so that it stays at the edge of the screen when the coach says more than fits. */}
      <div onClickCapture={(event) => { if (isSecondTap()) event.stopPropagation() }} className={css({ gridArea: '1 / 1 / -1 / 2', alignSelf: 'end', position: 'sticky', bottom: '0', zIndex: '2', w: 'full', bg: isBlack ? 'body' : 'surface', '& button:not([data-cancel])': { whiteSpace: 'nowrap', px: { base: '2', md: '3' } }, minH: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'opacity 160ms, visibility 160ms' }, isAside && !isBlack && { opacity: '0', visibility: 'hidden' })}>
        {isBlack
          ? <CancelKey onCancel={cancel} />
          : (
            <>
              <button type="button" aria-haspopup="dialog" aria-label={`Your solves, ${line}`} onClick={props.onOpenShelf} className={quiet}>{line}<Up /></button>
              <button type="button" role="switch" aria-checked={hasInspection} onClick={props.onToggleInspection} className={quiet}>Inspection {hasInspection ? <strong className={css({ color: 'ink', fontWeight: 'bold' })}>on</strong> : 'off'}</button>
              <button type="button" aria-label="New scramble" title="New scramble" onClick={props.onNewScramble} className={cx(quiet, css({ px: '0' }))}><Icon d={IC.again} size={18} strokeWidth={2.2} /></button>
            </>
          )}
      </div>
    </section>
  )
}

/** Room for the x, and the same on the other side. */
const BESIDE_TIME = 76
/** How wide a time is, in its own font size: a figure takes 0.63, a point or colon 0.26. */
const widthOf = (text: string) => [...text].reduce((sum, letter) => sum + (/\d/.test(letter) ? 0.63 : 0.26), 0).toFixed(2)

/** The clock draws itself, so the page and the cube are not drawn again for every hundredth. */
function Digits({ read, isRunning }: { read: () => string; isRunning: boolean }) {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!isRunning) return
    let frame = 0
    const step = () => { setTick((count) => count + 1); frame = requestAnimationFrame(step) }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [isRunning])
  const text = read()
  const [whole, fraction] = text.split('.')
  return <span style={{ fontSize: `min(1em, calc((100cqw - ${BESIDE_TIME}px) / ${widthOf(text)}))` }}>{whole}{fraction !== undefined && <span className={css({ opacity: '0.6' })}>.{fraction}</span>}</span>
}

function Split({ splits, isBare, onOpen }: { splits: StageSplit[]; isBare?: boolean; onOpen?: () => void }) {
  const total = splits.reduce((sum, split) => sum + split.seconds, 0) || 1
  return (
    <button type="button" aria-label="Open the solve breakdown" onClick={onOpen} className={css({ w: 'full', display: 'flex', flexDirection: 'column', gap: '2.5', borderRadius: 'control', cursor: 'pointer', _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '4px' } })}>
      <span className={css({ w: 'full', p: '3px', bg: 'body', borderRadius: 'control', display: 'flex', gap: '3px' })}>
        {splits.map((split, index) => <span key={split.label} className={css({ h: '5', borderRadius: '6px' })} style={{ width: `${(split.seconds / total) * 100}%`, background: STAGE_COLOURS[index] }} />)}
      </span>
      <span className={css({ w: 'full', display: 'flex', justifyContent: 'space-between', gap: '2', fontVariantNumeric: 'tabular-nums' }, isBare && { display: { base: 'none', md: 'flex' } })}>
        {splits.map((split, index) => (
          <span key={split.label} className={css({ display: 'inline-flex', alignItems: 'center', gap: '1.5', fontSize: 'clamp(12px, 3.7cqw, 16px)', color: 'inkVariant' })}>
            <StageKey colour={STAGE_COLOURS[index]} />{split.label} <strong className={css({ color: 'ink', fontWeight: 'bold' })}>{split.seconds.toFixed(1)}</strong>
          </span>
        ))}
      </span>
    </button>
  )
}
