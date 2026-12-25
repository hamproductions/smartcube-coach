import { useLayoutEffect, type ReactNode } from 'react'
import { css } from 'styled-system/css'
import { FACES, paintFace, useLook } from '../../app/look'
import { routeHref, type Section } from '../../app/route'
import { Icon, IC } from '../ui/Icon'
import { CubeNotice, CubeStatus } from './CubeStatus'

export const NAV: Array<{ section: Section; label: string; icon: string | readonly string[] }> = [
  { section: 'coach', label: 'Coach', icon: IC.coach },
  { section: 'solve', label: 'Solve', icon: IC.solve },
  { section: 'train', label: 'Train', icon: IC.target },
  { section: 'stats', label: 'Stats', icon: IC.progress },
  { section: 'study', label: 'Study', icon: IC.study },
  { section: 'settings', label: 'Settings', icon: IC.train }
]

const key = css({
  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1',
  minW: '0', minH: '14', borderRadius: 'sticker', bg: 'key', color: 'onBodyDim', textDecoration: 'none',
  fontSize: { base: '11px', sm: '13px' }, fontWeight: 'medium', transition: 'background 140ms, transform 90ms',
  '& svg': { color: 'var(--tint)' },
  _hover: { bg: '#3a3e46', color: 'onBody' }, _active: { transform: 'scale(0.95)' },
  _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' },
  '&[aria-current=page]': { bg: 'var(--sticker)', color: 'var(--on-sticker)', fontWeight: 'bold', '& svg': { color: 'var(--on-sticker)' }, _focusVisible: { outlineColor: 'var(--on-sticker)' } }
})

const sticker = (section: Section) => {
  const look = FACES[section]
  return { '--sticker': look.face, '--on-sticker': look.onFace, '--tint': look.tint } as React.CSSProperties
}

function Keys({ active, size }: { active: Section; size: number }) {
  return NAV.map((item) => (
    <a key={item.section} href={routeHref({ section: item.section })} aria-current={active === item.section ? 'page' : undefined} className={key} style={sticker(item.section)}>
      <Icon d={item.icon} size={size} strokeWidth={2.2} />
      {item.label}
    </a>
  ))
}

export function AppShell({ active, children }: { active: Section; children: ReactNode }) {
  const [look, setLook] = useLook()
  useLayoutEffect(() => { paintFace(active) }, [active])
  const other = look === 'dark' ? 'light' : 'dark'
  return (
    <div className={css({ h: '100dvh', display: 'flex', flexDirection: { base: 'column', md: 'row' }, bg: 'surface', color: 'ink' })}>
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
        <main className={css({ flex: '1', minH: '0', overflowY: 'auto', display: 'flex', flexDirection: 'column' })}>{children}</main>
      </div>

      <nav aria-label="Primary mobile" className={css({ display: { base: 'grid', md: 'none' }, gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '1', flexShrink: '0', bg: 'body', p: '1.5', pb: 'calc(env(safe-area-inset-bottom, 0px) + 6px)' })}>
        <Keys active={active} size={20} />
      </nav>
    </div>
  )
}
