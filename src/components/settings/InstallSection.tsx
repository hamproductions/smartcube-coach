import { useSyncExternalStore } from 'react'
import { css, cx } from 'styled-system/css'
import { supportsWebBluetooth } from '../../device/webBluetooth'
import { installApp, installWay, subscribeInstall, type InstallWay } from '../../pwa/install'
import { Section, card, primaryButton } from '../ui/Page'

const STEPS: Record<Exclude<InstallWay, 'button' | 'installed'>, string> = {
  ios: 'Tap Share, then Add to Home Screen.',
  'mac-safari': 'Choose File in the menu bar, then Add to Dock.',
  other: 'Open the menu of Chrome or Edge and choose Install. If it says Open instead, the app is installed already.'
}

export function InstallSection() {
  const way = useSyncExternalStore(subscribeInstall, installWay)
  if (way === 'installed') return null
  return (
    <Section id="install" title="Install" description="Cube Coach gets its own icon and window, and opens without a connection.">
      <div className={cx(card, css({ p: { base: '4', md: '5' }, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '3' }))}>
        {way === 'button'
          ? <button type="button" onClick={() => void installApp()} className={primaryButton}>Install Cube Coach</button>
          : <p>{STEPS[way]}</p>}
        {!supportsWebBluetooth() && <p className={css({ fontSize: 'sm', color: 'inkVariant', maxW: '70ch' })}>A smart cube cannot connect in this browser, installed or not. It can in Chrome or Edge on a computer or Android.</p>}
      </div>
    </Section>
  )
}
