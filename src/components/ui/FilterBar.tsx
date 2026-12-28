import { useId, useState, type ReactNode } from 'react'
import { css, cx } from 'styled-system/css'
import { isSame, type ResultFilter } from '../../domain/resultFilter'

const pillRaw = css.raw({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '1.5', minW: '0', minH: '44px', px: '2.5', borderRadius: 'control', bg: 'var(--field)', fontSize: 'sm', fontWeight: 'medium', whiteSpace: 'nowrap', cursor: 'pointer',
  _pressed: { bg: 'face', color: 'onFace', fontWeight: 'bold' }, _focusVisible: { outline: '3px solid', outlineColor: 'currentColor', outlineOffset: '-3px' }
})
const pill = css(pillRaw)
const field = css(pillRaw, { w: 'full', justifyContent: 'flex-start', colorScheme: 'light dark' })
const onBlack = css({ '--field': 'token(colors.key)' })
const onLight = css({ '--field': 'token(colors.container)' })
const line = css({ display: 'flex', gap: '1.5', '& > *': { flex: '1 1 auto' } })

export type QuickChoice = { label: string; patch: Partial<ResultFilter> }

const DAYS: QuickChoice[] = [{ label: 'Today', patch: { when: 'today' } }, { label: 'This week', patch: { when: 'week' } }]
const ORDERS: QuickChoice[] = [{ label: 'Best first', patch: { order: 'fastest' } }, { label: 'Slowest first', patch: { order: 'slowest' } }]
const OUTCOMES: QuickChoice[] = [{ label: 'Solved', patch: { outcome: 'solved' } }, { label: 'Missed', patch: { outcome: 'missed' } }]
const LIMITS: QuickChoice[] = [{ label: 'Under', patch: { than: 'under' } }, { label: 'Over', patch: { than: 'over' } }]

/** What to look at, in choices that fill when they are on and empty when they are tapped again. "All" takes everything off. */
export function FilterBar({ filter, none, words, quick, sets, isBlack = false, onChange }: {
  filter: ResultFilter
  /** The filter that means "nothing chosen" here. */
  none: ResultFilter
  words: string
  /** What fits this list, beside the days. */
  quick: QuickChoice[]
  sets?: { all: string[]; shown: string; own: string; onPick(set: string): void }
  isBlack?: boolean
  onChange(next: ResultFilter): void
}) {
  const [isOpen, setIsOpen] = useState(false)
  const panel = useId()
  const isEverything = isSame(filter, none) && (!sets || sets.shown === sets.own)
  const keysOf = ({ patch }: QuickChoice) => Object.keys(patch) as Array<keyof ResultFilter>
  const isOn = (choice: QuickChoice) => keysOf(choice).every((key) => filter[key] === choice.patch[key])
  const toggle = (choice: QuickChoice) => onChange({ ...filter, ...(isOn(choice) ? Object.fromEntries(keysOf(choice).map((key) => [key, none[key]])) : choice.patch) })
  const Pick = (choice: QuickChoice) => <button key={choice.label} type="button" aria-pressed={isOn(choice)} onClick={() => toggle(choice)} className={pill}>{choice.label}</button>
  const setDates = (patch: { from?: string; to?: string }) => {
    const next = { ...filter, ...patch }
    onChange({ ...next, when: next.from || next.to ? 'dates' : 'any' })
  }
  return (
    <div className={cx(css({ display: 'flex', flexDirection: 'column', gap: '1.5' }), isBlack ? onBlack : onLight)}>
      <div role="group" aria-label="Show" className={css({ display: 'flex', flexDirection: 'column', gap: '1.5' })}>
        <div className={cx(line, css({ '& > *': { flexBasis: '0' } }))}>
          {DAYS.map(Pick)}
          <button type="button" aria-pressed={isEverything} onClick={() => { onChange(none); sets?.onPick(sets.own) }} className={pill}>All</button>
        </div>
        <div className={line}>
          {quick.map(Pick)}
          <button type="button" aria-expanded={isOpen} aria-controls={panel} onClick={() => setIsOpen((open) => !open)} className={cx(pill, css({ fontWeight: 'semibold' }))}>{isOpen ? 'Less' : 'More'}</button>
        </div>
      </div>
      {isOpen && (
        <div id={panel} role="group" aria-label="More" className={css({ display: 'flex', flexDirection: 'column', gap: '1.5', pt: '1.5' })}>
          {sets && sets.all.length > 1 && (
            <Row label="Set"><div className={css({ display: 'flex', flexWrap: 'wrap', gap: '1.5' })}>{sets.all.map((name) => <button key={name} type="button" aria-pressed={sets.shown === name} onClick={() => { sets.onPick(sets.shown === name ? sets.own : name); onChange({ ...filter, caseId: '' }) }} className={pill}>{name}</button>)}</div></Row>
          )}
          <Row label="From, to">
            <div className={line}>
              <input type="date" aria-label="From" value={filter.from} max={filter.to || undefined} onChange={(event) => setDates({ from: event.target.value })} className={field} />
              <input type="date" aria-label="To" value={filter.to} min={filter.from || undefined} onChange={(event) => setDates({ to: event.target.value })} className={field} />
            </div>
          </Row>
          <Row label="Seconds">
            <div className={line}>
              {LIMITS.map(Pick)}
              <Seconds value={filter.seconds} onChange={(seconds) => onChange({ ...filter, seconds, than: filter.than === 'any' ? 'under' : filter.than })} />
            </div>
          </Row>
          <Row label="Order"><div className={line}>{ORDERS.map(Pick)}</div></Row>
          <Row label="Result"><div className={line}>{OUTCOMES.map(Pick)}</div></Row>
        </div>
      )}
      <p aria-live="polite" className={css({ pt: '1.5', fontSize: 'sm', fontWeight: 'semibold', lineHeight: '1.35' })}>{words}</p>
    </div>
  )
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className={css({ display: 'grid', gridTemplateColumns: '4.5rem minmax(0, 1fr)', alignItems: 'center', gap: '2' })}>
    <span className={css({ fontSize: 'sm', opacity: '0.75' })}>{label}</span>
    {children}
  </div>
)

/** Keeps what is being typed, so that an emptied field stays empty. */
function Seconds({ value, onChange }: { value: number; onChange(seconds: number): void }) {
  const [text, setText] = useState(String(value))
  const shown = Number(text) === value || text === '' ? text : String(value)
  return <input type="number" inputMode="decimal" aria-label="Seconds" min="0" step="any" value={shown} onChange={(event) => {
    setText(event.target.value)
    if (Number(event.target.value) > 0) onChange(Number(event.target.value))
  }} className={field} />
}
