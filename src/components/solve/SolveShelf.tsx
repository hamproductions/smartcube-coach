import { useMemo, useState, type ReactNode } from 'react'
import { css } from 'styled-system/css'
import { routeHref } from '../../app/route'
import type { Insight } from '../../domain/coachInsights'
import type { SolveRecord } from '../../domain/models'
import { NO_FILTER, inOrder, inWords, narrow, type Filtered, type ResultFilter } from '../../domain/resultFilter'
import { KINDS, kindOf, type SolveKind } from '../../domain/solveKind'
import { InsightCard } from '../history/InsightCard'
import { FilterBar, type QuickChoice } from '../ui/FilterBar'
import { secondaryButton } from '../ui/Page'
import { Later } from '../ui/Later'
import { Sheet } from '../ui/Sheet'
import { InspectionSwitches } from './InspectionSwitches'
import { averageRows, secondsOf, solveRows, type AverageRow, type SolveRow } from './solveRows'

const heading = css({ fontSize: 'md', fontWeight: 'bold' })

const FIRST_SHOWN = 10
const MORE = 50
/** The other two kinds, because the one being solved is what is shown anyway. */
const quickFor = (kind: SolveKind): QuickChoice[] => [...[...KINDS].reverse().filter(({ id }) => id !== kind).map(({ id, name }): QuickChoice => ({ label: name, patch: { kind: id } })), { label: 'Under 15', patch: { than: 'under', seconds: 15 } }]
const read = (solve: SolveRecord): Filtered => ({ at: solve.endedAt, ms: secondsOf(solve) * 1000, isMissed: solve.penalty === 'dnf', kind: kindOf(solve) })

type Props = {
  /** Every solve of every kind, newest first. */
  solves: SolveRecord[]
  /** The kind being solved now, which is what is shown until something else is asked for. */
  kind: SolveKind
  insights: Insight[]
  picker: ReactNode
  note?: string
  onOpen(id: string): void
  onClose(): void
}

/** What the solves add up to. It waits behind the line under the timer. */
export function SolveShelf(props: Props) {
  return (
    <Sheet label="Your solves" onClose={props.onClose}>
      <Later placeholder={<div className={css({ minH: '80dvh' })} />}><Shelf {...props} /></Later>
    </Sheet>
  )
}

function Shelf({ solves, kind, insights, picker, note, onOpen }: Props) {
  const [asked, setAsked] = useState<ResultFilter>()
  const none = useMemo<ResultFilter>(() => ({ ...NO_FILTER, kind }), [kind])
  const filter = asked ?? none
  const found = useMemo(() => narrow(solves, read, filter, Date.now()), [solves, filter])
  const rows = useMemo(() => solveRows(inOrder(found, read, filter.order)), [found, filter.order])
  const averages = useMemo(() => averageRows(found, found[0]), [found])
  return (
    <>
      <FilterBar filter={filter} none={none} words={inWords(found.length, ['solve', 'solves'], filter)} quick={quickFor(kind)} onChange={(next) => setAsked(next === none ? undefined : next)} />
      <Averages rows={averages} />
      {filter.order === 'newest' && <Trend solves={rows} />}
      <List solves={rows} hasDays={filter.order === 'newest'} onOpen={onOpen} />
      <section aria-label="Your next solves" className={css({ display: 'flex', flexDirection: 'column', gap: '2' })}>
        <h3 className={heading}>Your next solves</h3>
        {picker}
        {note && <p className={css({ fontSize: 'sm', color: 'inkVariant' })}>{note}</p>}
        <InspectionSwitches />
      </section>
      {insights.length > 0 && (
        <section aria-label="What to work on" className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}>
          <h3 className={heading}>What to work on</h3>
          {insights.map((insight) => <InsightCard key={insight.id} insight={insight} />)}
        </section>
      )}
      <a href={routeHref({ section: 'stats' })} className={secondaryButton}>All stats</a>
    </>
  )
}

function Averages({ rows }: { rows: AverageRow[] }) {
  return (
    <table aria-label="Averages" className={css({ w: 'full', fontVariantNumeric: 'tabular-nums', borderCollapse: 'collapse', '& td, & thead th': { textAlign: 'right' }, '& td, & th': { py: '1' } })}>
      <thead><tr className={css({ color: 'inkVariant', fontSize: 'sm' })}><td /><th className={css({ fontWeight: 'medium' })}>Now</th><th className={css({ fontWeight: 'medium' })}>Best</th></tr></thead>
      <tbody>
        {rows.filter((row) => row.label === 'single' || /\d/.test(row.best)).map((row) => (
          <tr key={row.label}>
            <th scope="row" className={css({ textAlign: 'left', fontWeight: 'medium', color: 'inkVariant' })}>{row.label}</th>
            <td className={css({ fontWeight: 'bold', fontSize: row.emphasis ? 'xl' : 'md' })}>{row.now}</td>
            <td className={css({ color: 'inkVariant' })}>{row.best}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Trend({ solves }: { solves: SolveRow[] }) {
  const [count, setCount] = useState(12)
  const points = solves.slice(0, count).reverse().map((solve) => Number(solve.time))
  const timed = points.filter(Number.isFinite)
  if (timed.length < 5) return null
  const low = Math.min(...timed)
  const span = Math.max(...timed) - low || 1
  const path = points.flatMap((value, index) => Number.isFinite(value) ? `${((index / (points.length - 1)) * 100).toFixed(1)},${(38 - ((value - low) / span) * 36).toFixed(1)}` : []).join(' L')
  return (
    <section aria-label="Trend" className={css({ display: 'flex', flexDirection: 'column', gap: '2' })}>
      <div className={css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between' })}>
        <h3 className={heading}>Trend</h3>
        <select aria-label="Solves in the trend" value={count} onChange={(event) => setCount(Number(event.target.value))} className={css({ minH: '44px', bg: 'container', borderRadius: 'control', color: 'ink', fontSize: 'sm', px: '2' })}>
          {[5, 12, 24].map((size) => <option key={size} value={size}>last {size}</option>)}
        </select>
      </div>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Solve time trend" className={css({ w: 'full', h: '16', color: 'ink', overflow: 'visible' })}>
        <path d={`M${path}`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
    </section>
  )
}

const dayOf = (at?: number) => at ? new Date(at).toDateString() : undefined

function List({ solves: all, hasDays, onOpen }: { solves: SolveRow[]; hasDays: boolean; onOpen(id: string): void }) {
  const [shown, setShown] = useState(FIRST_SHOWN)
  const solves = all.slice(0, shown)
  if (!solves.length) return <p className={css({ color: 'inkVariant', fontSize: 'sm' })}>No solves here.</p>
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '2' })}>
    <ol aria-label="Solves" className={css({ listStyle: 'none', m: '0', mx: '-2.5', p: '0', fontVariantNumeric: 'tabular-nums' })}>
      {solves.map((solve, index) => (
        <li key={solve.id}>
          {hasDays && index > 0 && dayOf(solve.endedAt) !== dayOf(solves[index - 1].endedAt) && <span className={css({ display: 'block', px: '2.5', pt: '4', pb: '1', fontSize: 'sm', fontWeight: 'medium', color: 'inkVariant' })}>{new Date(solve.endedAt!).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>}
          <button type="button" aria-current={solve.selected ? 'true' : undefined} onClick={() => onOpen(solve.id)} className={css({ w: 'full', display: 'flex', alignItems: 'center', gap: '2', px: '2.5', minH: '44px', borderRadius: 'control', cursor: 'pointer', _hover: { bg: 'floating' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' } })}>
            <span className={css({ fontWeight: solve.selected || solve.best ? 'heavy' : 'semibold' })}>{solve.time}</span>
            {solve.best && <span className={css({ fontSize: 'xs', color: 'inkVariant' })}>best</span>}
            <span className={css({ ml: 'auto', fontSize: 'sm', color: 'inkVariant' })}>{solve.tps} TPS</span>
          </button>
        </li>
      ))}
    </ol>
    {all.length > solves.length && <button type="button" onClick={() => setShown((count) => count + MORE)} className={secondaryButton}>Show {Math.min(MORE, all.length - solves.length)} more</button>}
    </div>
  )
}
