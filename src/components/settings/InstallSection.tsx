import { useSyncExternalStore, type ReactNode } from 'react'
import { css, cx } from 'styled-system/css'
import { ANDROID_APP, IOS_APP, IOS_INSTALL, installApp, installWay, subscribeInstall, type InstallWay } from '../../pwa/install'
import { Section, card, primaryButton, secondaryButton } from '../ui/Page'

const note = css({ fontSize: 'sm', color: 'inkVariant', maxW: '70ch' })
const row = css({ display: 'flex', gap: '2', flexWrap: 'wrap' })

const WAYS: Record<Exclude<InstallWay, 'installed'>, ReactNode> = {
  android: (
    <>
      <a href={ANDROID_APP} className={primaryButton}>Install the Android app</a>
      <p className={note}>Open the file once it has downloaded. The first time, Android asks you to allow apps from your browser.</p>
    </>
  ),
  ios: (
    <>
      <div className={row}>
        <a href={IOS_INSTALL} className={primaryButton}>Install with SideStore</a>
        <a href="https://docs.sidestore.io/" className={secondaryButton}>Set up SideStore first</a>
      </div>
      <p className={note}>Apple does not let a website install an app by itself. SideStore is a free helper app that can. You set it up once with a computer, and renew Cube Coach in it every 7 days. Your cube connects in the app, not in this browser.</p>
    </>
  ),
  button: <button type="button" onClick={() => void installApp()} className={primaryButton}>Install on this computer</button>,
  'mac-safari': <p>Choose File in the menu bar, then Add to Dock. A cube connects only in Chrome or Edge.</p>,
  other: <p>Open the menu of Chrome or Edge and choose Install. If it says Open instead, it is installed already.</p>
}

export function InstallSection() {
  const way = useSyncExternalStore(subscribeInstall, installWay)
  if (way === 'installed') return null
  const onPhone = way === 'android' || way === 'ios'
  return (
    <Section id="install" title="Install" description="Cube Coach gets its own icon and opens without a connection.">
      <div className={cx(card, css({ p: { base: '4', md: '5' }, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '3' }))}>
        {WAYS[way]}
        {!onPhone && (
          <div className={css({ display: 'flex', flexDirection: 'column', gap: '3', w: 'full', pt: '4', borderTopWidth: '1px', borderColor: 'floating' })}>
            <p className={note}>For a phone or tablet, open this page there. Or download the app file here.</p>
            <div className={row}>
              <a href={ANDROID_APP} className={secondaryButton}>Android app</a>
              <a href={IOS_APP} className={secondaryButton}>iPhone and iPad app</a>
            </div>
          </div>
        )}
      </div>
    </Section>
  )
}
