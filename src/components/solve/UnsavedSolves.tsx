import { useState, useSyncExternalStore } from 'react'
import { css } from 'styled-system/css'
import { announceSolveUpdated } from '../../device/recordCapture'
import { reanalyseStoredSolves } from '../../storage/reanalyseSolves'
import { getUnsaved, saveUnsaved, subscribeUnsaved } from '../../storage/saveSolve'
import { secondaryButton } from '../ui/Page'

export function UnsavedSolves() {
  const { solves, reason } = useSyncExternalStore(subscribeUnsaved, getUnsaved)
  const [busy, setBusy] = useState(false)
  if (solves.length === 0) return null

  const save = async () => {
    setBusy(true)
    const saved = await saveUnsaved()
    if (saved.length > 0) {
      const analysed = await reanalyseStoredSolves().catch(() => [])
      for (const solve of [...saved, ...analysed]) announceSolveUpdated(solve)
    }
    setBusy(false)
  }

  return (
    <div role="alert" className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', flexShrink: '0', gap: '3', px: '5', py: '3', borderBottomWidth: '2px', borderColor: 'error', fontSize: 'sm', color: 'ink' })}>
      <span className={css({ flex: '1 1 16rem', minW: '0' })}>
        <strong className={css({ color: 'error' })}>{solves.length === 1 ? '1 solve is not saved.' : `${solves.length} solves are not saved.`}</strong> Keep this window open, make some space on this device, then save again. The browser says: {reason}
      </span>
      <button type="button" className={secondaryButton} disabled={busy} onClick={() => void save()}>Save again</button>
    </div>
  )
}
