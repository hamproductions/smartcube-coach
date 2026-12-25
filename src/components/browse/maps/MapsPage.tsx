import { css } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import type { AlgorithmSheetId } from '../../../sheets/algorithmGroups'
import { textLink, noPrint } from '../look'
import { FlowChart } from './FlowChart'
import { MindMap } from './MindMap'
import { useMap } from './useMap'

const SETS: Array<{ id: AlgorithmSheetId; title: string; more?: { sheet: string; label: string } }> = [
  { id: 'pll', title: 'PLL', more: { sheet: 'pll-two-sides', label: 'Only the front and right in view? PLL from two sides' } },
  { id: 'oll', title: 'OLL' },
  { id: 'f2l', title: 'F2L' },
  { id: 'coll', title: 'COLL' },
  { id: 'winter', title: 'Winter' }
]
const LOOK = '-look'

const key = css({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minH: '48px', px: { base: '3', md: '5' }, borderRadius: '9px', bg: 'key', color: 'onBodyDim', fontSize: 'sm', fontWeight: 'semibold', textDecoration: 'none', textAlign: 'center', lineHeight: '1.15',
  _hover: { color: 'onBody' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' }, '&[aria-current=page]': { bg: 'face', color: 'onFace' }
})
const tray = css(noPrint, { display: 'flex', flexWrap: 'wrap', gap: '3px', p: '4px', bg: 'body', borderRadius: 'sticker' })
const href = (item: string) => routeHref({ section: 'browse', detail: 'maps', item })

export function MapsPage({ item = 'pll' }: { item?: string }) {
  const look = item.endsWith(LOOK)
  const set = SETS.find((entry) => entry.id === item.replace(LOOK, '')) ?? SETS[0]
  const { data, failed } = useMap(set.id)
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: { base: '6', md: '8' } })}>
      <div className={css({ display: 'flex', flexWrap: 'wrap', gap: '3', justifyContent: 'space-between' })}>
        <nav aria-label="Set" className={tray}>
          {SETS.map((entry) => <a key={entry.id} href={href(look ? `${entry.id}${LOOK}` : entry.id)} aria-current={entry.id === set.id ? 'page' : undefined} className={key}>{entry.title}</a>)}
        </nav>
        <nav aria-label="View" className={tray}>
          <a href={href(set.id)} aria-current={look ? undefined : 'page'} className={key}>Mind map</a>
          <a href={href(`${set.id}${LOOK}`)} aria-current={look ? 'page' : undefined} className={key}>What do you see?</a>
        </nav>
      </div>
      {failed ? <p role="alert">The map could not be drawn. Reload the page to try again.</p>
        : !data ? <p role="status" className={css({ fontSize: 'lg', fontWeight: 'semibold' })}>Drawing the map.</p>
          : look ? <FlowChart key={set.id} data={data} /> : <MindMap key={set.id} title={set.title} data={data} />}
      {look && set.more && <a href={routeHref({ section: 'sheets', detail: set.more.sheet })} className={textLink}>{set.more.label}</a>}
    </div>
  )
}
