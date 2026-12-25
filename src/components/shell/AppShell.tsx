import { useLayoutEffect, type ReactNode } from 'react'
import { css } from 'styled-system/css'
import { FACES, paintFace, useLook } from '../../app/look'
import { routeHref, type Section } from '../../app/route'
import { Glyph } from '../ui/Face'
import { Icon, IC } from '../ui/Icon'
import { CubeNotice, CubeStatus } from './CubeStatus'

/** Each page has a sign made of nine stickers: go, a solved face, the cross, rising bars, lines of text, a checkerboard. */
export const NAV: Array<{ section: Section; label: string; lit: string }> = [
  { section: 'coach', label: 'Coach', lit: 'x..xx.x..' },
  { section: 'solve', label: 'Solve', lit: 'xxxxxxxxx' },
  { section: 'train', label: 'Train', lit: '.x.xxx.x.' },
  { section: 'stats', label: 'Stats', lit: '..x.xxxxx' },
  { section: 'study', label: 'Study', lit: 'xxx...xxx' },
  { section: 'settings', label: 'Settings', lit: 'x.x.x.x.x' }
]

const key = css({
  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.5',
  minW: '0', minH: '14', borderRadius: 'sticker', bg: 'key', color: 'onBodyDim', textDecoration: 'none',
  fontSize: { base: '11px', sm: '13px' }, fontWeight: 'medium', transition: 'background 140ms, transform 90ms',
  '& svg': { color: 'var(--tint)' },
  _hover: { bg: '#3a3e46', color: 'onBody' }, _active: { transform: 'scale(0.95)' },
  _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' },
  '&[aria-current=page]': { bg: 'var(--sticker)', color: 'var(--on-sticker)', fontWeight: 'bold', '& svg': { color: 'var(--on-sticker)' }, _focusVisible: { outlineColor: 'var(--on-sticker)', outlineOffset: '-6px' } }
})

const sticker = (section: Section) => {
  const look = FACES[section]
  return { '--sticker': look.face, '--on-sticker': look.onFace, '--tint': look.tint } as React.CSSProperties
}

function Keys({ active, size }: { active: Section; size: number }) {
  return NAV.map((item) => (
    <a key={item.section} href={routeHref({ section: item.section })} aria-current={active === item.section ? 'page' : undefined} className={key} style={sticker(item.section)}>
      <Glyph lit={item.lit} size={size} />
      {item.label}
    </a>
  ))
}

/** `focused` is a running session: on a phone the page bar gives its room to the cube, and Stop leads out. */
export function AppShell({ active, focused, children }: { active: Section; focused?: boolean; children: ReactNode }) {
  const [look, setLook] = useLook()
  useLayoutEffect(() => { paintFace(active) }, [active])
  const other = look === 'dark' ? 'light' : 'dark'
  return (
    <div className={css({ h: '100dvh', display: 'flex', flexDirection: { base: 'column', md: 'row' }, bg: 'surface', color: 'ink' })}>
      <a href="#main" onClick={(event) => { event.preventDefault(); document.getElementById('main')?.focus() }} className={css({ position: 'absolute', zIndex: '60', top: '2', left: '2', px: '4', py: '3', borderRadius: 'control', bg: 'cube.u', color: 'body', fontWeight: 'bold', transform: 'translateY(-200%)', _focus: { transform: 'none' } })}>Skip to the page</a>
      <header className={css({ display: { base: 'flex', md: 'none' }, flexShrink: '0', alignItems: 'center', justifyContent: 'space-between', gap: '3', bg: 'body', px: '3', py: '1.5', pt: 'calc(env(safe-area-inset-top, 0px) + 6px)' })}>
        <button type="button" onClick={() => setLook(other)} aria-label={`Use ${other} colours`} className={css({ w: '11', h: '11', display: 'grid', placeItems: 'center', borderRadius: 'control', color: 'onBodyDim', cursor: 'pointer', _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' } })}><Icon d={look === 'dark' ? IC.sun : IC.moon} size={20} /></button>
        <CubeStatus />
      </header>

      <div className={css({ display: { base: 'none', md: 'flex' }, flexDirection: 'column', justifyContent: 'space-between', gap: '4', w: '92px', flexShrink: '0', bg: 'body', p: '2.5', overflowY: 'auto', scrollbarWidth: 'none' })}>
        <nav aria-label="Primary" className={css({ display: 'flex', flexDirection: 'column', gap: '1.5', '& > a': { minH: 'clamp(52px, 8dvh, 68px)' } })}>
          <Keys active={active} size={22} />
        </nav>
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '1.5' })}>
          <button type="button" onClick={() => setLook(other)} className={css({ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1.5', minH: '44px', borderRadius: 'control', color: 'onBodyDim', fontSize: '13px', cursor: 'pointer', _hover: { color: 'onBody', bg: 'key' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' } })}>
            <Icon d={look === 'dark' ? IC.sun : IC.moon} size={16} />
            {look === 'dark' ? 'Light' : 'Dark'}
          </button>
          <CubeStatus stacked />
        </div>
      </div>

      <div className={css({ flex: '1', minW: '0', minH: '0', display: 'flex', flexDirection: 'column' })}>
        <CubeNotice />
        <main id="main" tabIndex={-1} className={css({ position: 'relative', flex: '1', minH: '0', overflowY: 'auto', display: 'flex', flexDirection: 'column', _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' } })}>{children}</main>
      </div>

      <nav aria-label="Primary mobile" className={css({ display: { base: focused ? 'none' : 'grid', md: 'none' }, gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '1', flexShrink: '0', bg: 'body', p: '1.5', pb: 'calc(env(safe-area-inset-bottom, 0px) + 6px)' })}>
        <Keys active={active} size={20} />
      </nav>
    </div>
  )
}
