import { useState, useSyncExternalStore } from 'react'
import { css, cx } from 'styled-system/css'
import { Section, card, primaryButton, secondaryButton } from '../components/ui/Page'
import { accountPage, direct, phoneAccount, sync } from './sync'
import { sayPhase, sayWhen } from './words'

const noProblem = () => undefined
const row = css({ display: 'flex', gap: '2', flexWrap: 'wrap' })

export function SyncPanel() {
  const status = useSyncExternalStore(sync.subscribe, sync.getStatus)
  const problem = useSyncExternalStore(phoneAccount?.onProblem ?? (() => noProblem), phoneAccount?.problem ?? noProblem)
  const [busy, setBusy] = useState(false)
  if (direct && !direct.isConnected()) {
    return (
      <Section id="account" title="Sync with my account" description="Keeps your solves the same on all your devices, through your account on personal.ham-san.net. Only the owner can sign in there.">
        <div className={cx(card, css({ p: { base: '4', md: '5' }, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '3' }))}>
          {problem && <p role="alert" className={css({ fontWeight: 'medium' })}>{problem}</p>}
          <button type="button" className={secondaryButton} onClick={() => void direct?.connect()}>Connect</button>
        </div>
      </Section>
    )
  }
  const healthy = !['offline', 'signed-out', 'full', 'failed'].includes(status.phase)
  const syncNow = () => {
    setBusy(true)
    void sync.syncNow().finally(() => setBusy(false))
  }
  return (
    <Section id="account" title="Your account" description="Solves, drills, cases and settings are the same on every device where you are signed in.">
      <div className={`${card} ${css({ p: { base: '4', md: '5' }, display: 'flex', flexDirection: 'column', gap: '4' })}`}>
        <div className={css({ display: 'flex', gap: '3', alignItems: 'flex-start' })}>
          <span aria-hidden className={css({ mt: '1.5', w: '4', h: '4', borderRadius: '5px', borderWidth: '3px', borderColor: 'body', flexShrink: '0', bg: healthy ? 'go' : 'stop' })} />
          <div className={css({ display: 'flex', flexDirection: 'column', gap: '1', minW: '0' })}>
            <span role="status" className={css({ fontWeight: 'medium' })}>{sayPhase(status)}</span>
            <span className={css({ fontSize: 'sm', color: 'inkVariant' })}>{sayWhen(status.lastSynced)}</span>
            {status.refused > 0 && <span className={css({ fontSize: 'sm', color: 'error' })}>{status.refused} could not be saved: {status.message}</span>}
          </div>
        </div>
        <div className={row}>
          {status.phase === 'signed-out'
            ? <a className={primaryButton} href={`/auth/login?to=${encodeURIComponent(window.location.pathname)}`}>Sign in again</a>
            : <button type="button" className={secondaryButton} disabled={busy} onClick={syncNow}>Sync now</button>}
          {status.staged > 0 && <button type="button" className={secondaryButton} onClick={() => window.location.reload()}>Load newer settings</button>}
          <a className={secondaryButton} href={accountPage}>Devices and data</a>
        </div>
      </div>
    </Section>
  )
}
