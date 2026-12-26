import { useEffect, useSyncExternalStore } from 'react'
import { css } from 'styled-system/css'
import { secondaryButton } from '../components/ui/Page'
import { Notice } from './Notice'
import { sync } from './sync'
import { sayPhase } from './words'

export function FirstSync({ onDone }: { onDone(): void }) {
  const status = useSyncExternalStore(sync.subscribe, sync.getStatus)
  useEffect(() => {
    const waiting = new AbortController()
    void sync.firstSync(waiting.signal).then((isHere) => { if (isHere) onDone() })
    return () => waiting.abort()
  }, [onDone])
  return (
    <Notice title="Getting your solves" actions={<button type="button" className={secondaryButton} onClick={onDone}>Open without waiting</button>}>
      <p role="status">{status.phase === 'idle' ? 'Connecting to your account' : status.phase === 'offline' ? 'Not connected. It tries again by itself' : sayPhase(status)}</p>
      {status.total > 0 && (
        <div role="progressbar" aria-label="Solves received" aria-valuemin={0} aria-valuemax={status.total} aria-valuenow={status.done} className={css({ h: '5', p: '1', bg: 'body', borderRadius: 'control' })}>
          <div className={css({ h: 'full', bg: 'cube.d', borderRadius: '5px' })} style={{ width: `${(status.done / status.total) * 100}%` }} />
        </div>
      )}
    </Notice>
  )
}
