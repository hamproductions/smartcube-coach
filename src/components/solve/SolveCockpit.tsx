import type { ReactNode, Ref } from 'react'
import { useState } from 'react'
import { css, cx } from 'styled-system/css'
import type { Insight } from '../../domain/coachInsights'
import { InsightCard } from '../history/InsightCard'
import { Moves, WayBack } from '../ui/Moves'
import { bandSecondary, card, primaryButton, secondaryButton } from '../ui/Page'

export const STAGE_COLOURS = ['#ffffff', '#12b65a', '#ffd500', '#0b5bd3']

export type SolveRow = { id: string; tps: string; time: string; best?: boolean; selected?: boolean; endedAt?: number }
export type StageSplit = { label: string; seconds: number; delta?: string; deltaGood?: boolean; tps?: string }
export type AverageRow = { label: string; now: string; best: string; emphasis?: boolean }

export type SolveCockpitProps = {
  solveNumber?: number
  scramble: string
  elapsed: string
  timerRef?: Ref<HTMLDivElement>
  connected: boolean
  tps?: string
  turns?: number
  fluency?: string
  splits: StageSplit[]
  solves: SolveRow[]
  averages: AverageRow[]
  sessionName: string
  insights?: Insight[]
  onOpenInsights?(): void
  cube: ReactNode
  onConnect(): void
  onSelectSolve(id: string): void
  onReplay?(json: string): void | Promise<void>
  onReplayLive?(json: string): void | Promise<void>
  awaitingSolve?: boolean
  scrambleProgress?: { done: number; total: number; offTrack: boolean; undo: string[] }
  onNewScramble?(): void
  coach?: ReactNode
  /** Normal, slow or one-handed. */
  kindPicker?: ReactNode
  kindOffer?: ReactNode
  kindNote?: string
  /** The one thing to keep in mind, on screen while the solver looks at the scrambled cube. */
  reminder?: string
  yourTurn?: boolean
}

export function SolveCockpit({
  solveNumber, scramble, elapsed, timerRef, connected, tps, turns, fluency,
  splits, solves, averages, sessionName, insights, onOpenInsights, cube, onConnect, onSelectSolve, onReplay, onReplayLive,
  awaitingSolve, scrambleProgress, onNewScramble, coach, kindPicker, kindOffer, kindNote, reminder, yourTurn
}: SolveCockpitProps) {
  const moves = scramble.trim() ? scramble.trim().split(/\s+/) : []
  const offTrack = Boolean(scrambleProgress?.offTrack)
  const [trendWindow, setTrendWindow] = useState(12)
  const total = splits.reduce((sum, split) => sum + split.seconds, 0)
  const points = solves.slice(0, trendWindow).reverse().map((solve) => Number(solve.time))
  const timed = points.filter((value) => Number.isFinite(value))
  const low = Math.min(...timed)
  const span = Math.max(...timed) - low || 1
  const trend = timed.length > 1
    ? points.map((value, index) => ({ value, index })).filter(({ value }) => Number.isFinite(value)).map(({ value, index }, position) => {
        const x = (index / Math.max(1, points.length - 1)) * 100
        const y = 38 - ((value - low) / span) * 36
        return `${position === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
      }).join(' ')
    : ''
  const [whole, fraction] = elapsed.includes('.') ? elapsed.split('.') : [elapsed, undefined]

  const progress = scrambleProgress
  const compact = Boolean(coach) && !yourTurn
  return (
    <div className={css({
      flex: { lg: '1' }, minH: { lg: '0' }, display: 'grid',
      gridTemplateColumns: { base: 'minmax(0, 1fr)', lg: '13rem minmax(0, 1fr) 15rem' },
      gridTemplateAreas: { base: '"stage" "stats" "times"', lg: '"times stage stats"' }
    })}>
      <h1 className={css({ srOnly: true })}>Solve</h1>
      <aside aria-label="Session solves" className={cx(rail, css({ gridArea: 'times' }))}>
        <div className={css({ px: '4', pt: '5', pb: '2', display: 'flex', flexDirection: 'column', gap: '2' })}>
          <span className={css({ fontSize: 'md', fontWeight: 'bold' })}>{sessionName}</span>
          <span className={css({ display: 'grid', gridTemplateColumns: '1fr 1fr', fontSize: 'xs', color: 'inkVariant' })}>
            <span>Time</span>
            <span className={css({ textAlign: 'right' })}>TPS</span>
          </span>
        </div>
        <ol className={css({ flex: '1', minH: '0', overflowY: 'auto', listStyle: 'none', m: '0', px: '1.5', pb: '4', fontVariantNumeric: 'tabular-nums', maxH: { base: '22rem', lg: 'none' } })}>
          {solves.length === 0 && <li className={css({ px: '2.5', py: '4', color: 'inkVariant', fontSize: 'sm' })}>Your solves appear here.</li>}
          {solves.map((solve, position) => {
            const dayOf = (value: number | undefined) => value === undefined || !Number.isFinite(value) || value <= 0 ? undefined : new Date(value).toDateString()
            const day = dayOf(solve.endedAt)
            const startsNewDay = day !== undefined && position > 0 && day !== dayOf(solves[position - 1].endedAt)
            return (
              <li key={solve.id}>
                {startsNewDay && (
                  <span className={css({ display: 'block', px: '2.5', pt: '4', pb: '1', fontSize: 'xs', fontWeight: 'medium', color: 'inkVariant' })}>
                    {new Date(solve.endedAt as number).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onSelectSolve(solve.id)}
                  aria-current={solve.selected ? 'true' : undefined}
                  className={css({
                    w: 'full', display: 'grid', gridTemplateColumns: '1fr 1fr', px: '2.5', minH: '44px',
                    alignItems: 'center', borderRadius: 'control', cursor: 'pointer', textAlign: 'left', _hover: { bg: 'floating' },
                    _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' }
                  }, solve.selected && { bg: 'face', color: 'onFace', _hover: { bg: 'face' } })}
                >
                  <span className={css({ fontSize: 'md', fontWeight: solve.best ? 'heavy' : 'semibold' })}>{solve.time}{solve.best && <span className={css({ ml: '1.5', fontSize: 'xs' })}>best</span>}</span>
                  <span className={css({ textAlign: 'right', fontSize: 'sm', color: solve.selected ? 'onFace' : 'inkVariant' })}>{solve.tps}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </aside>

      <section aria-label="Solve" className={css({ gridArea: 'stage', minH: { lg: '0' }, overflowY: { lg: 'auto' }, display: 'flex', flexDirection: 'column', alignItems: 'center', px: { base: '4', lg: '8' }, pt: { base: '2.5', lg: '5' }, pb: '10', transition: 'background 140ms' }, yourTurn && { bg: 'cube.d', color: 'body' })}>
        {!yourTurn && kindPicker && <div className={css({ w: 'full', display: 'grid', justifyItems: 'center', mb: { base: '1.5', lg: '4' } })}>{kindPicker}</div>}
        <div className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2', w: 'full', maxW: '58rem' })}>
          <Moves label="Scramble" moves={moves} done={progress?.done ?? 0} offTrack={offTrack} faded={yourTurn} size={{ base: '22px', md: '34px' }} />
          <div aria-live="polite" className={css({ minH: { base: '6', lg: '9' }, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: { base: 'md', md: 'lg' }, fontWeight: 'medium', textAlign: 'center' })}>
            {offTrack ? <WayBack back={progress?.undo ?? []} lost="Getting a new scramble from where your cube is." />
              : progress && progress.total > 0 && progress.done < progress.total ? <span className={css({ fontSize: 'sm', color: 'inkVariant', fontVariantNumeric: 'tabular-nums' })}>{progress.done} / {progress.total}</span>
                : progress ? <strong className={css({ fontWeight: 'bold' })}>Scrambled. Inspect, then start turning.</strong> : null}
          </div>
        </div>

        <div className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center' }, compact && { flexDirection: { base: 'row', md: 'column' }, justifyContent: 'center', columnGap: '3' })}>
          <div className={css({ w: { base: '200px', md: 'min(36dvh, 340px)' }, aspectRatio: '1', flexShrink: '0', display: 'grid', placeItems: 'center' }, compact && { w: { base: '104px', md: 'min(30dvh, 280px)' } })}>{cube}</div>

          <div className={css({ textAlign: 'center' })}>
            <div ref={timerRef} aria-label="Timer" className={css({ fontSize: { base: '84px', md: 'clamp(110px, 13vw, 190px)' }, fontWeight: 'heavy', lineHeight: '0.95', letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums' }, compact && { fontSize: { base: '72px', md: 'clamp(110px, 13vw, 190px)' } })}>
              {whole}{fraction !== undefined && <span className={css({ opacity: '0.6' })}>.{fraction}</span>}
            </div>
            {!yourTurn && (tps || turns !== undefined || fluency) && (
              <p className={css({ mt: '2', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: '5', fontSize: 'md', fontWeight: 'medium', fontVariantNumeric: 'tabular-nums' }, compact && { columnGap: { base: '3', md: '5' }, fontSize: { base: 'sm', md: 'md' }, mt: { base: '1', md: '2' } })}>
                {solveNumber !== undefined && <span className={css({ color: 'inkVariant' }, compact && { display: { base: 'none', md: 'inline' } })}>Solve {solveNumber}</span>}
                {tps && <span>{tps} TPS</span>}
                {turns !== undefined && <span>{turns} turns</span>}
                {fluency && <span>{fluency} fluency</span>}
              </p>
            )}
          </div>
        </div>

        {yourTurn && reminder && <p className={css({ mt: '4', maxW: '30ch', textAlign: 'center', fontSize: { base: '22px', md: '30px' }, lineHeight: '1.15', fontWeight: 'bold', textWrap: 'balance' })}>{reminder}</p>}

        {!yourTurn && kindOffer && <div className={css({ w: 'full', display: 'grid', justifyItems: 'center', mt: { base: '3', md: '6' } })}>{kindOffer}</div>}
        {!yourTurn && kindNote && !kindOffer && <p className={css({ mt: '3', fontSize: 'md', fontWeight: 'medium', textAlign: 'center' })}>{kindNote}</p>}
        {!yourTurn && coach && !kindOffer && <div className={css({ w: 'full', display: 'grid', justifyItems: 'center', mt: { base: '3', md: '6' } })}>{coach}</div>}

        {yourTurn && connected && onNewScramble && (
          <div className={css({ mt: '6', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3' })}>
            <button type="button" onClick={onNewScramble} className={bandSecondary}>New scramble</button>
            <p className={css({ fontSize: 'sm' })}>To drop this solve, turn one side round twice.</p>
          </div>
        )}
        {!yourTurn && (
          <>
            <div className={css({ mt: '5', display: 'flex', alignItems: 'center', gap: '3', flexWrap: 'wrap', justifyContent: 'center' })}>
              {!connected && <button type="button" onClick={onConnect} className={primaryButton}>Connect cube</button>}
              {onNewScramble && <button type="button" onClick={onNewScramble} className={secondaryButton}>New scramble</button>}
            </div>
            <p className={css({ mt: '3', color: 'inkVariant', fontSize: 'sm', textAlign: 'center' })}>
              {connected ? 'Turn the cube to start. The timer stops when it is solved.' : (
                <>
                  <span className={css({ '@media (pointer: coarse)': { display: 'none' } })}>Without a cube, hold Space to start the timer. Any key stops it.</span>
                  <span className={css({ display: 'none', '@media (pointer: coarse)': { display: 'inline' } })}>Without a cube, hold the timer and let go to start. Tap anywhere to stop.</span>
                </>
              )}
            </p>
          </>
        )}

        {!yourTurn && ((splits.length > 0 && total > 0) || (insights && insights.length > 0)) && (
          <div className={css({ w: 'full', maxW: '46rem', mt: '8', display: 'flex', flexDirection: 'column', gap: '5' })}>
            {splits.length > 0 && total > 0 && (
              <section aria-label="CFOP split" className={cx(card, css({ p: { base: '4', md: '6' }, display: 'flex', flexDirection: 'column', gap: '4' }))}>
                <div className={css({ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' })}>
                  <h2 className={css({ fontWeight: 'bold', fontSize: 'lg' })}>{awaitingSolve ? 'Last solve split' : 'Split'}</h2>
                  <span className={css({ fontSize: 'sm', color: 'inkVariant', fontVariantNumeric: 'tabular-nums' })}>{total.toFixed(2)}s</span>
                </div>
                <div className={css({ p: '4px', bg: 'body', borderRadius: 'control' })}>
                  <div className={css({ h: '6', display: 'flex', gap: '3px' })}>
                    {splits.map((split, index) => (
                      <div key={split.label} title={`${split.label} ${split.seconds.toFixed(2)}s`} className={css({ borderRadius: '6px' })} style={{ width: `${(split.seconds / total) * 100}%`, background: STAGE_COLOURS[index % STAGE_COLOURS.length] }} />
                    ))}
                  </div>
                </div>
                <div className={css({ display: 'grid', gap: '4' })} style={{ gridTemplateColumns: `repeat(${Math.min(splits.length, 4)}, minmax(0, 1fr))` }}>
                  {splits.map((split, index) => (
                    <div key={split.label} className={css({ display: 'flex', flexDirection: 'column', gap: '0.5', fontVariantNumeric: 'tabular-nums' })}>
                      <span className={css({ display: 'flex', alignItems: 'center', gap: '2', fontSize: 'sm', fontWeight: 'medium' })}><StageKey colour={STAGE_COLOURS[index % STAGE_COLOURS.length]} />{split.label}</span>
                      <span className={css({ fontSize: { base: 'md', md: 'xl' }, fontWeight: 'bold' })}>
                        {split.seconds.toFixed(2)}s{split.delta && <span className={css({ fontSize: 'xs', ml: '1', color: split.deltaGood ? 'good' : 'error' })}>{split.delta}</span>}
                      </span>
                      {split.tps && <span className={css({ fontSize: 'xs', color: 'inkVariant' })}>{split.tps} TPS</span>}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {insights && insights.length > 0 && (
              <section aria-label="What to work on" className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}>
                <h2 className={css({ fontWeight: 'bold', fontSize: 'lg' })}>What to work on</h2>
                {insights.map((insight) => <InsightCard key={insight.id} insight={insight} />)}
                {onOpenInsights && <button type="button" onClick={onOpenInsights} className={cx(secondaryButton, css({ alignSelf: 'flex-start' }))}>All coaching in Stats</button>}
              </section>
            )}
          </div>
        )}
      </section>

      <aside aria-label="Averages" className={cx(rail, css({ gridArea: 'stats', overflowY: { lg: 'auto' }, p: '5', gap: '6' }))}>
        <table className={css({ w: 'full', fontVariantNumeric: 'tabular-nums', borderCollapse: 'collapse' })}>
          <thead>
            <tr className={css({ color: 'inkVariant', fontSize: 'xs' })}>
              <th className={css({ pb: '2' })} />
              <th className={css({ textAlign: 'right', fontWeight: 'normal', pb: '2' })}>Now</th>
              <th className={css({ textAlign: 'right', fontWeight: 'normal', pb: '2' })}>Best</th>
            </tr>
          </thead>
          <tbody>
            {averages.map((row) => (
              <tr key={row.label}>
                <th scope="row" className={css({ textAlign: 'left', fontWeight: row.emphasis ? 'bold' : 'medium', py: '1.5', fontSize: 'sm' })}>{row.label}</th>
                <td className={css({ textAlign: 'right', py: '1.5', fontSize: row.emphasis ? 'xl' : 'md', fontWeight: row.emphasis ? 'heavy' : 'semibold' })}>{row.now}</td>
                <td className={css({ textAlign: 'right', py: '1.5', fontSize: 'sm', color: 'inkVariant' })}>{row.best}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {trend && (
          <div className={css({ display: 'flex', flexDirection: 'column', gap: '2' })}>
            <div className={css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between' })}>
              <label htmlFor="trend-window" className={css({ fontSize: 'sm', fontWeight: 'medium' })}>Trend</label>
              <select id="trend-window" aria-label="Trend window" value={trendWindow} onChange={(event) => setTrendWindow(Number(event.target.value))} className={css({ minH: '44px', bg: 'surface', borderRadius: 'control', color: 'ink', fontSize: 'sm', px: '2' })}>
                <option value={5}>last 5</option>
                <option value={12}>last 12</option>
                <option value={50}>last 50</option>
              </select>
            </div>
            <svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Solve times trend" className={css({ w: 'full', h: '24', color: 'ink', overflow: 'visible' })}>
              <path d={trend} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
        )}
      </aside>
    </div>
  )
}

const rail = css({ minH: { lg: '0' }, display: 'flex', flexDirection: 'column', bg: 'container', borderTopWidth: { base: '6px', lg: '0' }, borderColor: 'surface' })

export function StageKey({ colour }: { colour: string }) {
  return <span aria-hidden className={css({ w: '3.5', h: '3.5', flexShrink: '0', borderRadius: '5px', borderWidth: '2px', borderColor: 'body' })} style={{ background: colour }} />
}
