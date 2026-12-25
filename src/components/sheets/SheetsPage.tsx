import { css } from 'styled-system/css'
import { routeHref } from '../../app/route'
import type { AlgorithmSheetId } from '../../sheets/algorithmGroups'
import { SHEETS, sheetById, type SheetInfo } from '../../sheets/sheets'
import { Face } from '../ui/Face'
import type { ColorScheme } from '../ui/LastLayerDiagram'
import { PageHeader, pageFrameRaw } from '../ui/Page'
import { ALGORITHM_SHEETS } from './algorithms'
import { SheetPreview } from './algorithms/SheetPreview'
import { useColourScheme } from '../ui/useColourScheme'
import { SKILL_SHEETS } from './skills'

const VIEWS = { ...ALGORITHM_SHEETS, ...SKILL_SHEETS }

/** The two sheets reached for most lie on top, drawn whole. */
const ON_TOP = ['oll', 'pll']

const sheetRaw = css.raw({
  display: 'flex', flexDirection: 'column', gap: '3', h: 'full', p: { base: '4', md: '5' }, bg: 'container', borderRadius: 'card', borderWidth: '2px', borderColor: 'transparent',
  color: 'ink', textDecoration: 'none', transition: 'transform 140ms, border-color 140ms',
  _hover: { borderColor: 'ink', transform: 'translateY(-4px)' }, _active: { transform: 'none' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' },
  _motionReduce: { transition: 'none', _hover: { transform: 'none' } }
})
const table = css.raw({ listStyle: 'none', p: '0', m: '0', display: 'grid', gap: '4' })
const place = {
  oll: css.raw({ gridColumn: { lg: 'span 7' } }),
  pll: css.raw({ gridColumn: { lg: 'span 5' } }),
  f2l: css.raw({ gridColumn: { sm: 'span 2' } })
}

function Sheet({ sheet, scheme, lead }: { sheet: SheetInfo; scheme: ColorScheme; lead?: boolean }) {
  return (
    <a href={routeHref({ section: 'sheets', detail: sheet.id })} className={css(sheetRaw)}>
      <span className={css({ display: 'flex', flexDirection: 'column', gap: '1' })}>
        <span className={css({ fontWeight: 'heavy', letterSpacing: '-0.02em', lineHeight: '1.1', fontSize: lead ? '2xl' : 'lg' })}>{sheet.title}</span>
        <span className={css({ fontSize: 'sm', color: 'inkVariant', lineHeight: '1.45' })}>{sheet.line}</span>
      </span>
      <span className={css({ mt: 'auto' })}>
        {ALGORITHM_SHEETS[sheet.id] ? <SheetPreview id={sheet.id as AlgorithmSheetId} scheme={scheme} /> : <Face stickers={sheet.face} size={44} />}
      </span>
    </a>
  )
}

function SheetTable() {
  const scheme = useColourScheme()
  const ready = SHEETS.filter((sheet) => VIEWS[sheet.id])
  const rest = ready.filter((sheet) => !ON_TOP.includes(sheet.id)).sort((left, right) => Number(right.id === 'f2l') - Number(left.id === 'f2l'))
  return (
    <div className={css(pageFrameRaw, { rowGap: { base: '4', md: '6' }, gridTemplateColumns: { base: 'minmax(16px, 1fr) minmax(0, 1160px) minmax(16px, 1fr)', md: 'minmax(40px, 1fr) minmax(0, 1160px) minmax(40px, 1fr)' } })}>
      <PageHeader title="Sheets" description="One look, then back to the cube." />
      <ul aria-label="The two big ones" className={css(table, { gridTemplateColumns: { base: 'minmax(0, 1fr)', lg: 'repeat(12, minmax(0, 1fr))' } })}>
        {ON_TOP.map((id) => <li key={id} className={css(id === 'oll' ? place.oll : place.pll)}><Sheet sheet={sheetById(id)!} scheme={scheme} lead /></li>)}
      </ul>
      <ul aria-label="The other sheets" className={css(table, { gridTemplateColumns: { base: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } })}>
        {rest.map((sheet) => <li key={sheet.id} className={css(sheet.id === 'f2l' && place.f2l)}><Sheet sheet={sheet} scheme={scheme} /></li>)}
      </ul>
    </div>
  )
}

export function SheetsPage({ id }: { id?: string }) {
  const View = sheetById(id) && id ? VIEWS[id] : undefined
  return View ? <View /> : <SheetTable />
}
