import { css } from 'styled-system/css'
import { routeHref } from '../../app/route'

export type BrowseTab = 'guides' | 'maps' | 'cases' | 'words' | 'saved' | 'read' | 'reconstruct'

const TABS: Array<{ id: BrowseTab; label: string }> = [
  { id: 'guides', label: 'Guides' },
  { id: 'maps', label: 'Maps' },
  { id: 'cases', label: 'Cases' },
  { id: 'words', label: 'Words' },
  { id: 'saved', label: 'Saved solves' },
  { id: 'read', label: 'Read a solve' },
  { id: 'reconstruct', label: 'Fix moves' }
]

const key = css({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minH: '48px', px: { base: '1', sm: '4' }, textAlign: 'center', lineHeight: '1.15',
  fontSize: { base: 'xs', sm: 'sm' }, fontWeight: 'semibold', borderRadius: '9px', bg: 'key', color: 'onBodyDim', textDecoration: 'none',
  _hover: { color: 'onBody' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' },
  '&[aria-current=page]': { bg: 'face', color: 'onFace' }
})

/** Seven keys in two rows on a phone, so none of them is ever out of sight. */
export function BrowseTabs({ active }: { active: BrowseTab }) {
  return (
    <nav aria-label="Browse views" className={css({ justifySelf: { base: 'stretch', sm: 'start' }, display: 'grid', gridTemplateColumns: { base: 'repeat(4, minmax(0, 1fr))', sm: 'repeat(7, auto)' }, gap: '3px', p: '4px', bg: 'body', borderRadius: 'sticker', _print: { display: 'none' } })}>
      {TABS.map((tab) => (
        <a key={tab.id} href={routeHref({ section: 'browse', detail: tab.id === 'guides' ? undefined : tab.id })} aria-current={tab.id === active ? 'page' : undefined} className={key}>{tab.label}</a>
      ))}
    </nav>
  )
}
