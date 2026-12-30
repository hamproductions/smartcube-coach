import { css } from 'styled-system/css'
import { routeHref, type Section } from '../../app/route'

export function SectionTabs({ section, tabs, active, label }: { section: Section; tabs: Array<{ id: string; label: string }>; active: string; label: string }) {
  return (
    <nav aria-label={label} className={css({ justifySelf: 'start', maxW: 'full', display: 'flex', gap: '3px', p: '4px', overflowX: 'auto', bg: 'body', borderRadius: 'sticker' })}>
      {tabs.map((tab) => (
        <a
          key={tab.id}
          href={routeHref({ section, detail: tab.id })}
          aria-current={tab.id === active ? 'page' : undefined}
          className={css({
            display: 'inline-flex', alignItems: 'center', minH: '48px', px: '5', whiteSpace: 'nowrap', fontSize: 'sm', fontWeight: 'semibold', borderRadius: '9px',
            bg: 'key', color: 'onBodyDim', textDecoration: 'none', _hover: { color: 'onBody' },
            _focusVisible: { outline: '3px solid', outlineColor: 'currentColor', outlineOffset: '-3px' },
            '&[aria-current=page]': { bg: 'face', color: 'onFace' }
          })}
        >{tab.label}</a>
      ))}
    </nav>
  )
}
