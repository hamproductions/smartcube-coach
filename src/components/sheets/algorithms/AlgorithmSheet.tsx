import { useEffect, useRef, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { useRoute } from '../../../app/route'
import type { Slot } from '../../../domain/caseArt'
import type { AlgorithmRecord } from '../../../domain/models'
import type { AlgorithmGroup, AlgorithmSheetId } from '../../../sheets/algorithmGroups'
import { sheetById } from '../../../sheets/sheets'
import { readChoice, writeChoice } from '../../train/f2l/remember'
import { footKey, primaryButton, secondaryButton } from '../../ui/Page'
import { useColourScheme } from '../../ui/useColourScheme'
import { SheetFrame } from '../SheetFrame'
import { CaseEntry } from './CaseEntry'
import { JumpLinks, SlotSwitch, goToGroup, groupAnchor } from './SheetBar'
import { drillCases, useAlgorithmSheet } from './useAlgorithmSheet'

const SLOT_KEY = 'sheet:f2l-slot'
const SLOTS: readonly Slot[] = ['FR', 'FL', 'BL', 'BR']
/** A family bigger than this gets the whole width, a smaller one shares its row. */
const HALF = 6

const paper = css.raw({ bg: 'container', borderRadius: 'card', px: { base: '3', md: '4' }, pt: '1.5', pb: '3', minW: '0', scrollMarginTop: '64px', _print: { p: '0', pb: '2', bg: 'transparent' } })
const columns = css.raw({ columnCount: { base: '1', md: '2', xl: '3' }, columnGap: '4', '& > section': { breakInside: 'avoid', mb: '3' }, _print: { columnCount: '2', columnGap: '20px', '& > section': { mb: '6px', breakInside: 'auto' } } })
const rows = css.raw({ display: 'grid', gap: '4', gridTemplateColumns: { base: 'minmax(0, 1fr)', xl: 'repeat(2, minmax(0, 1fr))' }, _print: { display: 'block' } })
const cases = css.raw({ listStyle: 'none', p: '0', m: '0', display: 'grid', columnGap: '4', rowGap: '1.5', _print: { rowGap: '5px', columnGap: '14px' } })
const across = {
  one: css.raw({ gridTemplateColumns: 'minmax(0, 1fr)' }),
  half: css.raw({ gridTemplateColumns: { base: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))', xl: 'repeat(2, minmax(0, 1fr))' }, _print: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' } }),
  full: css.raw({ gridTemplateColumns: { base: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' }, _print: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' } })
}

/** Up to 80 cases with their pictures: what is not on the screen costs no layout. */
const isDrawnWhenSeen = css.raw({ contentVisibility: 'auto', containIntrinsicSize: 'auto 420px', _print: { contentVisibility: 'visible' } })

export function AlgorithmSheet({ id }: { id: AlgorithmSheetId }) {
  const sheet = sheetById(id)!
  const { item } = useRoute()
  const [slot, setSlot] = useState<Slot>(() => (id === 'f2l' ? readChoice(SLOT_KEY, SLOTS, 'FR') : 'FR'))
  const [covered, setCovered] = useState(false)
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const [opening, setOpening] = useState('')
  const scheme = useColourScheme()
  const { groups, arrows, records, entryFor, failed } = useAlgorithmSheet(id, slot)
  const arrived = useRef(false)

  useEffect(() => {
    if (!groups || arrived.current) return
    arrived.current = true
    if (item) goToGroup(id, item)
  }, [groups, id, item])

  const costly = records.filter((record) => entryFor(record).reason)
  const dense = id === 'pll'
  const cover = () => { setCovered(!covered); setOpen(new Set()) }
  const toggle = (caseId: string) => setOpen((current) => {
    const next = new Set(current)
    if (!next.delete(caseId)) next.add(caseId)
    return next
  })
  const drill = (key: string, cases: AlgorithmRecord[]) => {
    if (opening) return
    setOpening(key)
    void drillCases(cases).finally(() => setOpening(''))
  }
  const pickSlot = (next: Slot) => { setSlot(next); setOpen(new Set()); writeChoice(SLOT_KEY, next) }

  const renderGroup = (group: AlgorithmGroup) => {
    const full = group.records.length > HALF
    const heading = groupAnchor(id, group.id)
    return (
      <section key={group.id} aria-labelledby={heading} className={css(paper, isDrawnWhenSeen, !dense && full && { gridColumn: { xl: '1 / -1' } }, group.records.length === 1 && { alignSelf: 'start' })}>
        <div className={css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '3', mb: '0.5', _print: { mb: '1', breakAfter: 'avoid' } })}>
          <h2 id={heading} tabIndex={-1} className={css({ fontSize: 'md', lineHeight: '1.25', fontWeight: 'bold', _print: { fontSize: '13px' } })}>{group.title}</h2>
          <button type="button" aria-label={`Drill ${group.title}, ${group.records.length} ${group.records.length === 1 ? 'case' : 'cases'}`} aria-disabled={Boolean(opening) || undefined} onClick={() => drill(group.id, group.records)} className={css({ flexShrink: '0', minH: '44px', px: '2.5', borderRadius: 'control', fontSize: 'sm', fontWeight: 'semibold', textDecoration: 'underline', textUnderlineOffset: '3px', cursor: 'pointer', _hover: { bg: 'floating' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' }, _print: { display: 'none' } })}>{opening === group.id ? 'Opening' : `Drill ${group.records.length}`}</button>
        </div>
        <ul className={css(cases, dense && { rowGap: '1' }, dense ? across.one : full ? across.full : across.half)}>
          {group.records.map((record) => <CaseEntry key={record.id} entry={entryFor(record)} scheme={scheme} arrows={arrows?.get(record.id)} covered={covered} open={open.has(record.id)} size={dense ? 58 : 68} onToggle={() => toggle(record.id)} />)}
        </ul>
      </section>
    )
  }

  return (
    <SheetFrame sheet={sheet} wide actions={<button type="button" aria-pressed={covered} className={footKey} onClick={cover}>{covered ? 'Show the turns' : 'Hide the turns'}</button>}>
      {id === 'f2l' && <SlotSwitch slot={slot} onSlot={pickSlot} />}
      {costly.length > 0 && <button type="button" className={cx(primaryButton, css({ justifySelf: 'start', _print: { display: 'none' } }))} aria-disabled={Boolean(opening) || undefined} onClick={() => drill('costly', costly)}>{opening === 'costly' ? 'Opening' : `Drill the ${costly.length} that cost you most`}</button>}
      {groups && groups.length > 4 && !dense && <JumpLinks sheet={id} groups={groups} />}
      {failed && <p role="alert" className={css({ color: 'error', fontSize: 'md' })}>The pictures of the cases did not load. Reload the page. <button type="button" className={secondaryButton} onClick={() => window.location.reload()}>Reload the page</button></p>}
      {!groups && !failed && <p className={css({ py: '8', color: 'inkVariant' })}>Drawing the cases.</p>}
      {groups && <div className={css(dense ? columns : rows)}>{groups.map(renderGroup)}</div>}
      {id === 'f2l' && slot !== 'FR' && <p className={css({ fontSize: 'sm', color: 'inkVariant', _print: { display: 'none' } })}>Cases with the edge stuck in another slot are given for the front right slot only.</p>}
    </SheetFrame>
  )
}
