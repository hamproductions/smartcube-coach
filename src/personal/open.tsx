import type { ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { BringPage } from './BringPage'
import { FirstSync } from './FirstSync'
import { followChanges, sync } from './sync'
import { SyncPanel } from './SyncPanel'

export const AccountPanel: ComponentType | undefined = SyncPanel

/** Runs before the app reads anything. Answers true when another page took the place of the app. */
export async function openPersonal(root: HTMLElement) {
  await sync.applyStaged()
  if (!await sync.hasSynced().catch(() => true)) {
    const first = createRoot(root)
    await new Promise<void>((resolve) => first.render(<FirstSync onDone={resolve} />))
    first.unmount()
  }
  if (new URLSearchParams(window.location.search).has('bring')) {
    createRoot(root).render(<BringPage />)
    return true
  }
  followChanges()
  sync.start()
  return false
}
