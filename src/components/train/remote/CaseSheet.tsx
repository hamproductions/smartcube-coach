import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { css, cx } from 'styled-system/css'
import type { AlgorithmRecord } from '../../../domain/models'
import { learningState } from '../../../domain/training'
import { caseInWords, caseTitle, subsetTitle } from '../../../domain/caseTitle'
import { CasePicture } from '../../ui/CaseTag'
import { CASE_SETS, LEARNING_FILTERS, filterSetSubset, subsetsForSet, type CaseSet } from '../cases/catalogue'
import { F2L_ORDERS, ORDER_LABEL } from '../f2l/queue'
import type { Choice, chosenCases } from './choice'
import { pill } from './look'

const tileClass = css({
  position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1', px: '1', pt: '2.5', pb: '1.5', minH: '104px', minW: '0', borderRadius: 'sticker', bg: 'key', color: 'onBody', cursor: 'pointer',
  borderWidth: '3px', borderColor: 'transparent', contentVisibility: 'auto', containIntrinsicSize: 'auto 116px',
  _pressed: { borderColor: 'face' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' }
})

const caption = css({ maxW: 'full', fontSize: '11px', lineHeight: '1.3', color: 'onBodyDim' })

const SETS: CaseSet[] = [...new Set<CaseSet>(['F2L', 'OLL', 'PLL', ...CASE_SETS])]

const YOURS = 'yours'

const STATE = { unlearned: 'new', learning: 'learning', finished: 'learned' } as const

export function CaseSheet({ choice, chosen, building, yours, canBeYours, onChange, onPick, onClose, opener }: {
  choice: Choice
  /** Set while the cases shown are the solver's dearest ones, with what each costs in looking and in turning. */
  yours?: { notes: Map<string, string> }
  canBeYours: boolean
  /** The cases marked by hand. None means all of them. */
  onPick: (caseIds: string[]) => void
  chosen: ReturnType<typeof chosenCases>
  building: boolean
  onChange: (patch: Partial<Choice>) => void
  onClose: () => void
  /** What gets the keyboard back. */
  opener: RefObject<HTMLButtonElement | null>
}) {
  const [isFiltering, setIsFiltering] = useState(false)
  const filters = [choice.subset !== 'All', choice.learning !== 'All', choice.order !== 'smart', choice.failedFirst].filter(Boolean).length
  const dialog = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  const picked = new Set(chosen.byHand.map((record) => record.id))
  const subsets = subsetsForSet(choice.set, chosen.inSet)
  const toggle = (id: string) => onPick(picked.has(id) ? [...picked].filter((entry) => entry !== id) : [...picked, id])

  useEffect(() => {
    dialog.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close.current()
      }
      if (event.key !== 'Tab') return
      const stops = [...dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), select') ?? []]
      const edge = event.shiftKey ? stops[0] : stops.at(-1)
      if (document.activeElement !== edge && dialog.current?.contains(document.activeElement) && document.activeElement !== dialog.current) return
      event.preventDefault()
      const goal = event.shiftKey ? stops.at(-1) : stops[0]
      goal?.focus()
    }
    window.addEventListener('keydown', onKey)
    const { current } = opener
    return () => {
      window.removeEventListener('keydown', onKey)
      current?.focus()
    }
  }, [opener])

  return (
    <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Cases to practise" className={css({ position: 'fixed', inset: '0', zIndex: '50', bg: 'body', color: 'onBody', display: 'flex', flexDirection: 'column', outline: 'none', pt: 'env(safe-area-inset-top, 0px)' })}>
      <div className={css({ flex: '1', overflowY: 'auto', w: 'full', maxW: '960px', mx: 'auto', px: '4', pt: '3', pb: '6', display: 'flex', flexDirection: 'column', gap: '2' })}>
        <div className={css({ display: 'flex', gap: '2', flexShrink: '0' })}>
          <label className={css({ position: 'relative', flex: '1', minW: '0' })}>
            <span className={css({ srOnly: true })}>Set</span>
            <select value={yours ? YOURS : choice.set} onChange={(event) => event.target.value === YOURS ? onChange({ yours: true }) : onChange({ set: event.target.value as CaseSet, subset: 'All', learning: 'All' })} className={cx(pill, css({ w: 'full', minH: '52px', fontSize: 'lg', fontWeight: 'bold', appearance: 'none', pr: '10' }))}>
              {canBeYours && <option value={YOURS}>Costs you most</option>}
              {SETS.map((set) => <option key={set} value={set}>{set}</option>)}
            </select>
            <span aria-hidden className={css({ position: 'absolute', right: '4', top: '50%', transform: 'translateY(-50%)', w: '0', h: '0', borderLeft: '6px solid transparent', borderRight: '6px solid transparent', borderTop: '7px solid', borderTopColor: 'face', pointerEvents: 'none' })} />
          </label>
          <button type="button" aria-expanded={isFiltering} aria-pressed={filters > 0} onClick={() => setIsFiltering((open) => !open)} className={cx(pill, css({ minH: '52px' }))}>{filters ? `Filter, ${filters} on` : 'Filter'}</button>
        </div>
        {isFiltering && (
          <div className={css({ display: 'flex', flexDirection: 'column', gap: '3', flexShrink: '0', py: '2' })}>
            {!yours && subsets.length > 1 && (
              <Group label="Group">
                {['All', ...subsets].map((subset) => <SubsetPill key={subset} subset={subset} pressed={choice.subset === subset && !picked.size} records={subset === 'All' ? [] : filterSetSubset(choice.set, chosen.inSet, subset)} onClick={() => onChange({ subset, picked: { ...choice.picked, [choice.set]: [] } })} />)}
              </Group>
            )}
            {!yours && <Group label="Learned">
              {LEARNING_FILTERS.map((learning) => <button key={learning} type="button" aria-pressed={choice.learning === learning} className={pill} onClick={() => onChange({ learning, picked: { ...choice.picked, [choice.set]: [] } })}>{learning === 'All' ? 'Any' : learning === 'Unlearned' ? 'New' : learning}</button>)}
            </Group>}
            <Group label="Order">
              {F2L_ORDERS.map((order) => <button key={order} type="button" aria-pressed={choice.order === order} className={pill} onClick={() => onChange({ order })}>{ORDER_LABEL[order]}</button>)}
              <button type="button" aria-pressed={choice.failedFirst} className={pill} onClick={() => onChange({ failedFirst: !choice.failedFirst })}>Repeat missed cases sooner</button>
            </Group>
            <Group label="Cube with a gyroscope">
              <button type="button" aria-pressed={choice.gyro !== false} className={pill} onClick={() => onChange({ gyro: choice.gyro === false })}>Tilts when you tilt your cube</button>
            </Group>
          </div>
        )}
        {building && <p role="status" className={css({ py: '6', color: 'onBodyDim' })}>Preparing the {choice.set} cases. This takes a few seconds the first time.</p>}
        {!building && !chosen.cases.length && <p role="status" className={css({ py: '6', color: 'onBodyDim' })}>No cases here. Choose Any or another group.</p>}
        <div className={css({ display: 'grid', gap: '1.5', pt: '1', gridTemplateColumns: 'repeat(auto-fill, minmax(108px, 1fr))' })}>
          {chosen.cases.map((record) => <Tile key={record.id} record={record} note={yours?.notes.get(record.id)} picked={picked.has(record.id)} onToggle={() => toggle(record.id)} />)}
        </div>
      </div>
      <div className={css({ flexShrink: '0', display: 'flex', gap: '2', w: 'full', maxW: '960px', mx: 'auto', px: '4', pt: '2', pb: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' })}>
        {picked.size > 0 && <button type="button" className={pill} onClick={() => onPick([])}>Clear</button>}
        <button type="button" disabled={!chosen.pool.length} onClick={onClose} className={css({ flex: '1', minH: '56px', borderRadius: 'sticker', bg: 'face', color: 'onFace', fontSize: 'lg', fontWeight: 'bold', cursor: 'pointer', _disabled: { opacity: '0.45', cursor: 'not-allowed' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '2px' } })}>
          {chosen.pool.length === 1 ? 'Practise 1 case' : `Practise ${picked.size ? '' : 'all '}${chosen.pool.length} cases`}
        </button>
      </div>
    </div>
  )
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className={css({ display: 'flex', flexWrap: 'wrap', gap: '1.5', maxH: '40dvh', overflowY: 'auto' })}>
      <span className={css({ w: 'full', fontSize: 'sm', color: 'onBodyDim' })}>{label}</span>
      {children}
    </div>
  )
}

function SubsetPill({ subset, pressed, records, onClick }: { subset: string; pressed: boolean; records: AlgorithmRecord[]; onClick: () => void }) {
  const title = subsetTitle(subset)
  return (
    <button type="button" aria-pressed={pressed} aria-label={title || `${records[0]?.algorithm ?? subset} group`} className={pill} onClick={onClick}>
      {title || <CasePicture record={records[0]} size={36} silent />}
    </button>
  )
}

function Tile({ record, note, picked, onToggle }: { record: AlgorithmRecord; note?: string; picked: boolean; onToggle: () => void }) {
  const state = learningState(record)
  return (
    <button type="button" aria-pressed={picked} aria-label={`${caseInWords(record)}, ${note ?? STATE[state]}`} onClick={onToggle} className={tileClass}>
      <CasePicture record={record} size={72} silent />
      <span className={cx(caption, note ? css({ whiteSpace: 'pre-line', textAlign: 'center' }) : css({ truncate: true }))}>{note ?? caseTitle(record.name)}</span>
      {state !== 'unlearned' && <span aria-hidden className={css({ position: 'absolute', top: '1.5', right: '1.5', w: '2.5', h: '2.5', borderRadius: '3px', bg: state === 'finished' ? 'go' : 'cube.d' })} />}
    </button>
  )
}
