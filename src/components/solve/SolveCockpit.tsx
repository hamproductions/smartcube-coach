import type { ReactNode, Ref } from 'react'
import { css, cx } from 'styled-system/css'
import { CubeAway } from '../shell/CubeStatus'
import { Icon, IC } from '../ui/Icon'
import { Moves, WayBack } from '../ui/Moves'
import { primaryButton } from '../ui/Page'
import { StageKey } from '../ui/StageKey'
import { useSwipe } from '../ui/useSwipe'
import type { StageSplit } from './solveRows'
import type { InspectionView } from './useInspectionClock'

const STAGE_COLOURS = ['#ffffff', '#12b65a', '#ffd500', '#0b5bd3']

/** At rest there is the last solve and the next scramble. Then only what the hands are doing. */
export type SolveMoment = 'rest' | 'scrambling' | 'scrambled' | 'solving'

export type SolveCockpitProps = {
  moment: SolveMoment
  scramble: string
  progress?: { done: number; offTrack: boolean; undo: string[] }
  elapsed: string
  /** Counts down between the scramble and the first turn, for those who want it. */
  inspection?: InspectionView
  hasInspection: boolean
  /** The last time stays until it is closed or the next solve starts. */
  isTimeClosed: boolean
  timerRef?: Ref<HTMLDivElement>
  connected: boolean
  connecting: boolean
  splits: StageSplit[]
  /** Kind of solves and the averages, in one line. */
  line: string
  cube: ReactNode
  coach?: ReactNode
  offer?: ReactNode
  /** The one thing to keep in mind, on screen while the solver looks at the scrambled cube. */
  reminder?: string
  /** The extras stay out of the way until they are wanted. */
  isAside: boolean
  onConnect(): void
  onCloseTime(): void
  onToggleInspection(): void
  onNewScramble(): void
  onOpenSolve?(): void
  onOpenShelf(): void
}

const zone = css({ minH: { base: '168px', md: '190px' }, w: 'full', maxW: '58rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2' })
const quiet = css({ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '2', minW: '44px', minH: '44px', px: '3', borderRadius: 'control', color: 'inkVariant', fontSize: 'sm', fontWeight: 'medium', fontVariantNumeric: 'tabular-nums', cursor: 'pointer', _hover: { color: 'ink' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' } })

const digits = css({ fontSize: { base: 'min(27vw, 128px)', md: 'clamp(140px, 19vw, 210px)' }, fontWeight: 'heavy', lineHeight: '0.95', letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums' })
const MOODS = { calm: css({ color: 'cube.u' }), soon: css({ color: 'cube.d' }), late: css({ color: 'stop' }) }

export function SolveCockpit(props: SolveCockpitProps) {
  const { moment, scramble, progress, elapsed, inspection, hasInspection, isTimeClosed, timerRef, connected, connecting, splits, line, cube, coach, offer, reminder, isAside } = props
  const swipe = useSwipe(props.onCloseTime)
  const isBlack = moment === 'scrambled' || moment === 'solving'
  const moves = scramble.trim() ? scramble.trim().split(/\s+/) : []
  const [whole, fraction] = elapsed.includes('.') ? elapsed.split('.') : [elapsed, undefined]
  // Without a cube the time is also what is held to start.
  const hasTime = isBlack || !isTimeClosed || !connected
  const isCubeShown = moment === 'scrambling' || (moment === 'rest' && isTimeClosed)
  return (
    <section aria-label="Solve" className={css({ flex: '1', display: 'flex', flexDirection: 'column', alignItems: 'center', px: { base: '4', md: '8' }, pt: { base: '4', md: '7' }, pb: '1', transition: 'background 160ms, color 160ms' }, isBlack && { bg: 'body', color: 'onBody' })}>
      <h1 className={css({ srOnly: true })}>Solve</h1>

      <div className={zone}>
        {!isBlack && <Moves label="Scramble" moves={moves} done={progress?.done ?? 0} offTrack={progress?.offTrack} size={{ base: '25px', md: '38px' }} />}
        <div aria-live="polite">{!isBlack && progress?.offTrack && <WayBack back={progress.undo} lost="Getting a new scramble from where your cube is." />}</div>
      </div>

      {hasTime && (
        <div {...(isBlack ? {} : swipe)} className={css({ position: 'relative', w: 'full', maxW: '46rem', display: 'flex', justifyContent: 'center', touchAction: 'pan-y' })}>
          <div ref={timerRef} aria-label="Timer" className={cx(digits, css({ userSelect: 'none', WebkitUserSelect: 'none' }), inspection ? MOODS[inspection.mood] : moment === 'scrambled' && css({ color: 'cube.d' }))}>
            {inspection ? inspection.text : <>{whole}{fraction !== undefined && <span className={css({ opacity: '0.6' })}>.{fraction}</span>}</>}
          </div>
          {!isBlack && !isTimeClosed && <button type="button" aria-label="Close the time" onClick={props.onCloseTime} className={cx(quiet, css({ position: 'absolute', top: '-10', right: { base: '-2', md: '0' }, px: '0' }))}><Icon d="M6 6l12 12M18 6L6 18" size={18} strokeWidth={2.4} /></button>}
        </div>
      )}

      {isBlack && (
        <div className={css({ textAlign: 'center', mt: '5', minH: '14' })}>
          {inspection && <p role="status" className={css({ mb: '3', minH: '1.5em', fontSize: { base: '22px', md: '30px' }, fontWeight: 'heavy', color: inspection.mood === 'late' ? 'stop' : 'cube.d' })}>{inspection.call}</p>}
          {moment === 'scrambled' && reminder && <p className={css({ maxW: '26ch', fontSize: { base: '22px', md: '30px' }, lineHeight: '1.2', fontWeight: 'bold', textWrap: 'balance' })}>{reminder}</p>}
        </div>
      )}

      {isCubeShown && (
        <div className={css({ flex: '1 1 200px', w: 'full', minH: '180px', containerType: 'size', display: 'grid', placeItems: 'center' })}>
          <div className={css({ w: 'min(94cqw, 94cqh)', maxW: '560px', aspectRatio: '1' })}>{cube}</div>
        </div>
      )}

      {moment === 'rest' && (
        <div className={css({ w: 'full', maxW: '32rem', mt: { base: '5', md: '6' }, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: { base: '5', md: '7' } }, !isCubeShown && { flex: '1' })}>
          {!isTimeClosed && splits.length > 0 && <Split splits={splits} onOpen={props.onOpenSolve} />}
          {!connected ? (
            <div className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3' })}>
              <button type="button" onClick={props.onConnect} disabled={connecting} className={primaryButton}>{connecting ? 'Connecting' : 'Connect cube'}</button>
              <p className={css({ fontSize: 'sm', lineHeight: '1.4', color: 'inkVariant' })}>
                <CubeAway otherwise={(
                  <>
                    <span className={css({ '@media (pointer: coarse)': { display: 'none' } })}>Or hold Space and let go to start by hand.</span>
                    <span className={css({ display: 'none', '@media (pointer: coarse)': { display: 'inline' } })}>Or hold the time and let go to start by hand.</span>
                  </>
                )} />
              </p>
            </div>
          ) : !isTimeClosed && (offer ?? coach)}
        </div>
      )}
      {isBlack && <div className={css({ flex: '1' })} />}

      <div className={css({ minH: '44px', mt: '3', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'opacity 160ms, visibility 160ms' }, isAside && { opacity: '0', visibility: 'hidden' })}>
        {isBlack
          ? <button type="button" onClick={props.onNewScramble} className={cx(quiet, css({ color: 'onBodyDim', _hover: { color: 'onBody' } }))}>Drop this one, new scramble</button>
          : (
            <>
              <button type="button" aria-haspopup="dialog" aria-label={`Your solves, ${line}`} onClick={props.onOpenShelf} className={quiet}>{line}<Icon d="M6 15l6-6 6 6" size={16} strokeWidth={2.4} /></button>
              <button type="button" role="switch" aria-checked={hasInspection} onClick={props.onToggleInspection} className={quiet}>Inspection {hasInspection ? <strong className={css({ color: 'ink', fontWeight: 'bold' })}>on</strong> : 'off'}</button>
              <button type="button" aria-label="New scramble" title="New scramble" onClick={props.onNewScramble} className={cx(quiet, css({ px: '0' }))}><Icon d={IC.again} size={18} strokeWidth={2.2} /></button>
            </>
          )}
      </div>
    </section>
  )
}

function Split({ splits, onOpen }: { splits: StageSplit[]; onOpen?: () => void }) {
  const total = splits.reduce((sum, split) => sum + split.seconds, 0) || 1
  return (
    <button type="button" aria-label="Open the whole solve" onClick={onOpen} className={css({ w: 'full', display: 'flex', flexDirection: 'column', gap: '2.5', borderRadius: 'control', cursor: 'pointer', _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '4px' } })}>
      <span className={css({ w: 'full', p: '3px', bg: 'body', borderRadius: 'control', display: 'flex', gap: '3px' })}>
        {splits.map((split, index) => <span key={split.label} className={css({ h: '5', borderRadius: '6px' })} style={{ width: `${(split.seconds / total) * 100}%`, background: STAGE_COLOURS[index] }} />)}
      </span>
      <span className={css({ w: 'full', display: 'flex', justifyContent: 'space-between', gap: '2', fontVariantNumeric: 'tabular-nums' })}>
        {splits.map((split, index) => (
          <span key={split.label} className={css({ display: 'inline-flex', alignItems: 'center', gap: '1.5', fontSize: { base: 'sm', md: 'md' }, color: 'inkVariant' })}>
            <StageKey colour={STAGE_COLOURS[index]} />{split.label} <strong className={css({ color: 'ink', fontWeight: 'bold' })}>{split.seconds.toFixed(1)}</strong>
          </span>
        ))}
      </span>
    </button>
  )
}
