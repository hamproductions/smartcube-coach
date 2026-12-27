import { useLayoutEffect, useSyncExternalStore, type ReactNode } from 'react'
import { css } from 'styled-system/css'
import { FACES, paintFace, useLook } from '../../app/look'
import { routeHref, type Section } from '../../app/route'
import { useCubeOn } from '../../device/cubeRemote'
import { ANDROID_APP, installApp, installWay, subscribeInstall, type InstallWay } from '../../pwa/install'
import { Glyph } from '../ui/Face'
import { Icon, IC } from '../ui/Icon'
import { CubeNotice, CubeStatus } from './CubeStatus'

type Page = { section: Section; label: string; lit: string }

/**
 * The app has three parts: coaching with a cube in the hands, sheets for one quick look, and
 * things to browse. Each page has a sign made of nine stickers.
 */
const PARTS: Array<Page & { pages?: Page[] }> = [
  {
    section: 'coach', label: 'Coach', lit: 'x..xx.x..',
    pages: [
      { section: 'solve', label: 'Solve', lit: 'xxxxxxxxx' },
      { section: 'train', label: 'Train', lit: '.x.xxx.x.' },
      { section: 'stats', label: 'Stats', lit: '..x.xxxxx' }
    ]
  },
  { section: 'sheets', label: 'Sheets', lit: 'xx.xx.xx.' },
  { section: 'browse', label: 'Browse', lit: 'xxx...xxx' }
]
const SETTINGS: Page = { section: 'settings', label: 'Settings', lit: 'x.x.x.x.x' }

const partOf = (section: Section) => PARTS.find((part) => part.section === section || part.pages?.some((page) => page.section === section))

const keyRaw = css.raw({
  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.5',
  minW: '0', minH: '14', borderRadius: 'sticker', bg: 'key', color: 'onBodyDim', textDecoration: 'none',
  fontSize: { base: '11px', sm: '13px' }, fontWeight: 'medium', transition: 'background 140ms, transform 90ms',
  '& svg': { color: 'var(--tint)' },
  _hover: { bg: '#3a3e46', color: 'onBody' }, _active: { transform: 'scale(0.95)' },
  _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' },
  '&[aria-current]': { bg: 'var(--sticker)', color: 'var(--on-sticker)', fontWeight: 'bold', '& svg': { color: 'var(--on-sticker)' }, _focusVisible: { outlineColor: 'var(--on-sticker)', outlineOffset: '-6px' } }
})

const sticker = (section: Section) => {
  const look = FACES[section]
  return { '--sticker': look.face, '--on-sticker': look.onFace, '--tint': look.tint } as React.CSSProperties
}

/** `within` lights the key of the part that holds the open page. */
function Key({ page, active, within, size, small, tall }: { page: Page; active: boolean; within?: boolean; size?: number; small?: boolean; tall?: boolean }) {
  return (
    <a href={routeHref({ section: page.section })} aria-current={active ? 'page' : within ? 'true' : undefined} className={css(keyRaw, small && { minH: '44px', fontSize: '13px' }, tall && { minH: 'clamp(56px, 9dvh, 76px)' })} style={sticker(page.section)}>
      {size && <Glyph lit={page.lit} size={size} />}
      {page.label}
    </a>
  )
}

const iconKey = css({ w: '11', h: '11', display: 'grid', placeItems: 'center', borderRadius: 'control', color: 'onBodyDim', cursor: 'pointer', _hover: { color: 'onBody' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' }, '&[aria-current=page]': { bg: 'key', color: 'onBody' } })

const railButton = css({ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1.5', minH: '44px', borderRadius: 'control', color: 'onBodyDim', fontSize: '13px', cursor: 'pointer', _hover: { color: 'onBody', bg: 'key' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' } })

function InstallKey({ way, label, className, children }: { way: InstallWay; label?: string; className: string; children: ReactNode }) {
  if (way === 'button') return <button type="button" onClick={() => void installApp()} aria-label={label} className={className}>{children}</button>
  if (way === 'android') return <a href={ANDROID_APP} aria-label={label} className={className}>{children}</a>
  if (way === 'ios') return <a href={routeHref({ section: 'settings' })} aria-label={label} className={className}>{children}</a>
  return null
}

/**
 * `focused` is a running session: on a phone the page bar gives its room to the cube, and Stop
 * leads out. `deep` is a page with its own row of links, so the row of coaching pages steps aside.
 * With `caseOnScreen`, and in a trainer once a cube is connected, everything about the app itself
 * steps aside and the room goes to the cube.
 */
export function AppShell({ active, focused, deep, caseOnScreen, children }: { active: Section; focused?: boolean; deep?: boolean; caseOnScreen?: boolean; children: ReactNode }) {
  const [look, setLook] = useLook()
  const way = useSyncExternalStore(subscribeInstall, installWay)
  const cubeOn = useCubeOn()
  const bare = caseOnScreen || (deep && cubeOn)
  useLayoutEffect(() => { paintFace(active) }, [active])
  const other = look === 'dark' ? 'light' : 'dark'
  const part = partOf(active)
  return (
    <div className={css({ h: '100dvh', display: 'flex', flexDirection: { base: 'column', md: 'row' }, bg: 'surface', color: 'ink', _print: { display: 'block', h: 'auto', bg: 'white' } })}>
      <a href="#main" onClick={(event) => { event.preventDefault(); document.getElementById('main')?.focus() }} className={css({ position: 'absolute', zIndex: '60', top: '2', left: '2', px: '4', py: '3', borderRadius: 'control', bg: 'cube.u', color: 'body', fontWeight: 'bold', transform: 'translateY(-200%)', _focus: { transform: 'none' } })}>Skip to the page</a>
      <header className={css({ display: { base: bare ? 'none' : 'flex', md: 'none' }, flexShrink: '0', alignItems: 'center', justifyContent: 'space-between', gap: '3', bg: 'body', px: '3', py: '1.5', pt: 'calc(env(safe-area-inset-top, 0px) + 6px)', _print: { display: 'none' } })}>
        <div className={css({ display: 'flex' })}>
          <a href={routeHref({ section: 'settings' })} aria-label="Settings" aria-current={active === 'settings' ? 'page' : undefined} className={iconKey}><Icon d={IC.train} size={20} /></a>
          <button type="button" onClick={() => setLook(other)} aria-label={`Use ${other} colours`} className={iconKey}><Icon d={look === 'dark' ? IC.sun : IC.moon} size={20} /></button>
          <InstallKey way={cubeOn ? 'installed' : way} label="Install Cube Coach" className={iconKey}><Icon d={IC.install} size={20} /></InstallKey>
        </div>
        <CubeStatus />
      </header>

      {part?.pages && !focused && !deep && (
        <nav aria-label="Coaching pages" className={css({ display: { base: 'grid', md: 'none' }, gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '1', flexShrink: '0', bg: 'body', px: '1.5', pb: '1.5', pt: bare ? 'calc(env(safe-area-inset-top, 0px) + 6px)' : '0', _print: { display: 'none' } })}>
          {[{ ...part, label: 'Today' }, ...part.pages].map((page) => <Key key={page.section} page={page} active={active === page.section} small />)}
        </nav>
      )}

      <div className={css({ display: { base: 'none', md: 'flex' }, flexDirection: 'column', justifyContent: 'space-between', gap: '4', w: '92px', flexShrink: '0', bg: 'body', p: '2.5', overflowY: 'auto', scrollbarWidth: 'none', _print: { display: 'none' } })}>
        <nav aria-label="Primary" className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}>
          {PARTS.map((entry) => (
            <div key={entry.section} className={css({ display: 'flex', flexDirection: 'column', gap: '1' })}>
              <Key page={entry} active={active === entry.section} size={24} tall />
              {entry.pages?.map((page) => <Key key={page.section} page={page} active={active === page.section} small />)}
            </div>
          ))}
          {!bare && <Key page={SETTINGS} active={active === 'settings'} small />}
        </nav>
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '1.5' })}>
          {!bare && <><InstallKey way={way} className={railButton}><Icon d={IC.install} size={16} />Install</InstallKey>
          <button type="button" onClick={() => setLook(other)} className={railButton}>
            <Icon d={look === 'dark' ? IC.sun : IC.moon} size={16} />
            {look === 'dark' ? 'Light' : 'Dark'}
          </button></>}
          <CubeStatus stacked bare={bare} />
        </div>
      </div>

      <div className={css({ flex: '1', minW: '0', minH: '0', display: 'flex', flexDirection: 'column', pt: { base: bare && !caseOnScreen ? 'env(safe-area-inset-top, 0px)' : '0', md: '0' }, _print: { display: 'block' } })}>
        <CubeNotice />
        <main id="main" tabIndex={-1} className={css({ position: 'relative', flex: '1', minH: '0', overflowY: 'auto', display: 'flex', flexDirection: 'column', _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' }, _print: { overflow: 'visible', display: 'block' } })}>{children}</main>
      </div>

      <nav aria-label="Primary mobile" className={css({ display: { base: focused ? 'none' : 'grid', md: 'none' }, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '1', flexShrink: '0', bg: 'body', p: '1.5', pb: 'calc(env(safe-area-inset-bottom, 0px) + 6px)', _print: { display: 'none' } })}>
        {PARTS.map((entry) => <Key key={entry.section} page={entry} active={active === entry.section} within={part?.section === entry.section} size={20} />)}
      </nav>
    </div>
  )
}
