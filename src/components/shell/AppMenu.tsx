import { useSyncExternalStore, type ReactNode } from 'react'
import { css } from 'styled-system/css'
import { useLook } from '../../app/look'
import { routeHref } from '../../app/route'
import { ANDROID_APP, installApp, installWay, subscribeInstall } from '../../pwa/install'
import { Icon, IC } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'
import { CubeStatus } from './CubeStatus'

const row = css({ w: 'full', display: 'flex', alignItems: 'center', gap: '3', minH: '52px', px: '3', borderRadius: 'control', color: 'onBody', textAlign: 'left', textDecoration: 'none', fontSize: 'md', fontWeight: 'medium', cursor: 'pointer', _hover: { bg: 'key' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' } })

/** Everything about the app and the cube that is not practice. */
export function AppMenu({ onClose }: { onClose: () => void }) {
  const [look, setLook] = useLook()
  const way = useSyncExternalStore(subscribeInstall, installWay)
  const other = look === 'dark' ? 'light' : 'dark'
  const install: ReactNode = <><Icon d={IC.install} size={20} />Install the app</>
  return (
    <Sheet label="Menu" side="left" isBlack onClose={onClose}>
      <CubeStatus onDone={onClose} />
      <ul className={css({ listStyle: 'none', m: '0', mx: '-3', p: '0' })}>
        <li><a href={routeHref({ section: 'stats' })} onClick={onClose} className={row}><Icon d={IC.progress} size={20} />Stats</a></li>
        <li><a href={routeHref({ section: 'settings' })} onClick={onClose} className={row}><Icon d={IC.train} size={20} />Settings</a></li>
        <li><button type="button" onClick={() => setLook(other)} className={row}><Icon d={look === 'dark' ? IC.sun : IC.moon} size={20} />{other === 'dark' ? 'Dark colours' : 'Light colours'}</button></li>
        {way === 'button' && <li><button type="button" onClick={() => void installApp()} className={row}>{install}</button></li>}
        {way === 'android' && <li><a href={ANDROID_APP} className={row}>{install}</a></li>}
        {way === 'ios' && <li><a href={routeHref({ section: 'settings', detail: 'install' })} onClick={onClose} className={row}>{install}</a></li>}
      </ul>
    </Sheet>
  )
}
