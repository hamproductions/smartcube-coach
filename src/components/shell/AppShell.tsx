import { useState, type ReactNode } from 'react'
import { css } from 'styled-system/css'
import { FACES } from '../../app/look'
import { routeHref, type Section } from '../../app/route'
import { useAside } from '../../app/stepAside'
import { useCubeConnection } from '../../device/CubeConnection'
import { Glyph } from '../ui/Face'
import { AppMenu } from './AppMenu'
import { CubeNotice } from './CubeStatus'

type Page = { section: Section; label: string; lit: string }

/** The same five pages in the same order everywhere: along the bottom of a phone, down the side of anything wider. */
const PAGES: Page[] = [
  { section: 'coach', label: 'Coach', lit: 'x..xx.x..' },
  { section: 'solve', label: 'Solve', lit: 'xxxxxxxxx' },
  { section: 'train', label: 'Train', lit: '.x.xxx.x.' },
  { section: 'sheets', label: 'Sheets', lit: 'xx.xx.xx.' },
  { section: 'browse', label: 'Browse', lit: 'xxx...xxx' }
]
/** Pages without a key of their own light the one they belong to. */
const HOME: Partial<Record<Section, Section>> = { stats: 'coach' }

const key = css({
  flex: { base: '1', md: 'none' }, minW: '0', minH: { base: '52px', md: '68px' }, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: { base: '1', md: '1.5' },
  borderRadius: 'control', color: 'onBodyDim', textDecoration: 'none', cursor: 'pointer', fontSize: { base: '11px', md: '13px' }, fontWeight: 'medium', fontVariantNumeric: 'tabular-nums',
  _hover: { color: 'onBody' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' },
  '&[aria-current]': { color: 'onBody', fontWeight: 'bold', '& svg': { color: 'var(--tint)' } }
})

/**
 * `focused` is a running session: on a phone the bar gives its room to the cube, and Stop leads out.
 * `asksForCube` is a page with its own Connect button.
 * `isOpening`: the page of the last tap is still being drawn, and the one before it steps back at once.
 */
export function AppShell({ active, isOpening, focused, asksForCube, children }: { active: Section; isOpening?: boolean; focused?: boolean; asksForCube?: boolean; children: ReactNode }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { handle, batteryLevel } = useCubeConnection()
  const aside = useAside()
  const isGone = aside !== 'here'
  const lit = HOME[active] ?? active
  return (
    <div className={css({ h: '100dvh', display: 'flex', flexDirection: { base: 'column', md: 'row' }, bg: 'surface', color: 'ink', _print: { display: 'block', h: 'auto', bg: 'white' } })}>
      <a href="#main" onClick={(event) => { event.preventDefault(); document.getElementById('main')?.focus() }} className={css({ position: 'absolute', zIndex: '60', top: '2', left: '2', px: '4', py: '3', borderRadius: 'control', bg: 'cube.u', color: 'body', fontWeight: 'bold', transform: 'translateY(-200%)', _focus: { transform: 'none' } })}>Skip to the page</a>

      <div className={css({ order: { base: '2', md: '0' }, display: { base: focused ? 'none' : 'block', md: 'block' }, flexShrink: '0', w: { md: '92px' }, transition: 'background 160ms', _print: { display: 'none' } }, aside === 'gone' ? { bg: 'surface' } : { bg: 'body' })}>
        <nav aria-label="Primary" className={css({ h: 'full', display: 'flex', flexDirection: { base: 'row', md: 'column' }, gap: '1', px: { base: '1', md: '2' }, pt: { base: '1', md: 'calc(env(safe-area-inset-top, 0px) + 12px)' }, pb: { base: 'calc(env(safe-area-inset-bottom, 0px) + 4px)', md: '3' }, transition: 'opacity 160ms, visibility 160ms' }, isGone && { opacity: '0', visibility: 'hidden' })}>
          {PAGES.map((page) => (
            <a key={page.section} href={routeHref({ section: page.section })} aria-current={active === page.section ? 'page' : lit === page.section ? 'true' : undefined} className={key} style={{ '--tint': FACES[page.section].tint } as React.CSSProperties}>
              <Glyph lit={page.lit} size={20} />
              {page.label}
            </a>
          ))}
          <button type="button" aria-haspopup="dialog" aria-label={handle ? `Menu, cube connected${batteryLevel === undefined ? '' : `, battery ${batteryLevel}%`}` : 'Menu'} aria-current={active === 'settings' ? 'true' : undefined} onClick={() => setIsMenuOpen(true)} className={`${key} ${css({ mt: { md: 'auto' } })}`} style={{ '--tint': FACES.settings.tint } as React.CSSProperties}>
            <span aria-hidden className={css({ h: '20px', display: 'grid', placeItems: 'center' })}>
              {handle
                ? <span className={css({ display: 'inline-flex', alignItems: 'center', gap: '1', fontSize: '12px', fontWeight: 'bold', color: 'onBody' })}><span className={css({ w: '2.5', h: '2.5', borderRadius: '3px', bg: 'go' })} />{batteryLevel !== undefined && `${batteryLevel}%`}</span>
                : <Glyph lit="...xxx..." size={20} />}
            </span>
            Menu
          </button>
        </nav>
      </div>

      <div className={css({ position: 'relative', order: '1', flex: '1', minW: '0', minH: '0', display: 'flex', flexDirection: 'column', bg: 'body', pt: 'env(safe-area-inset-top, 0px)', _print: { display: 'block' } })}>
        <CubeNotice isSaidOnPage={asksForCube} />
        <div className={css({ position: 'relative', flex: '1', minH: '0', display: 'flex', flexDirection: 'column', _print: { display: 'block' } })}>
          <main id="main" tabIndex={-1} aria-busy={isOpening || undefined} className={css({ position: 'relative', flex: '1', minH: '0', overflowY: 'auto', display: 'flex', flexDirection: 'column', bg: 'surface', _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' }, _print: { overflow: 'visible', display: 'block' } })}>{children}</main>
          {/* Fading the page itself would paint all of it once more, which a large sheet makes slow. */}
          <div aria-hidden className={css({ position: 'absolute', inset: '0', zIndex: '55', bg: 'body', pointerEvents: 'none', willChange: 'opacity', transition: 'opacity 80ms', _print: { display: 'none' } }, { opacity: isOpening ? '0.55' : '0' })} />
        </div>
      </div>
      {isMenuOpen && <AppMenu onClose={() => setIsMenuOpen(false)} />}
    </div>
  )
}
