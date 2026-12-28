import { css } from 'styled-system/css'
import { routeHref } from '../../app/route'
import type { AlgorithmSheetId } from '../../sheets/algorithmGroups'
import { SHEETS, sheetById } from '../../sheets/sheets'
import { Face } from '../ui/Face'
import { ALGORITHM_SHEETS } from './algorithms'
import { SheetPreview as SheetPicture } from './algorithms/SheetPreview'
import { useColourScheme } from '../ui/useColourScheme'
import { SKILL_SHEETS } from './skills'

const VIEWS = { ...ALGORITHM_SHEETS, ...SKILL_SHEETS }

const tile = css({
  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '3', minH: { base: '132px', md: '190px' }, p: '3', bg: 'container', borderRadius: 'card', color: 'ink', textAlign: 'center', textDecoration: 'none',
  fontSize: { base: 'md', md: 'lg' }, lineHeight: '1.15', fontWeight: 'bold', _hover: { bg: 'floating' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' }
})
/** The ones reached for most come first. */
const FIRST = ['oll', 'pll', 'f2l']

function SheetTable() {
  const scheme = useColourScheme()
  const place = (id: string) => FIRST.includes(id) ? FIRST.indexOf(id) : FIRST.length
  const sheets = SHEETS.filter((sheet) => VIEWS[sheet.id]).sort((left, right) => place(left.id) - place(right.id))
  return (
    <div className={css({ flex: '1', w: 'full', maxW: '60rem', mx: 'auto', px: { base: '4', md: '8' }, py: { base: '4', md: '8' }, display: 'grid', alignContent: 'center' })}>
      <h1 className={css({ srOnly: true })}>Sheets</h1>
      <ul className={css({ listStyle: 'none', p: '0', m: '0', display: 'grid', gap: { base: '2', md: '4' }, gridTemplateColumns: { base: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' }, '& > :first-child': { gridColumn: { base: '1 / -1', md: 'auto' } } })}>
        {sheets.map((sheet) => (
          <li key={sheet.id} className={css({ display: 'grid' })}>
            <a href={routeHref({ section: 'sheets', detail: sheet.id })} className={tile}>
              {ALGORITHM_SHEETS[sheet.id] ? <SheetPicture id={sheet.id as AlgorithmSheetId} scheme={scheme} /> : <Face stickers={sheet.face} size={64} />}
              {sheet.title}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function SheetsPage({ id }: { id?: string }) {
  const View = sheetById(id) && id ? VIEWS[id] : undefined
  return View ? <View /> : <SheetTable />
}
