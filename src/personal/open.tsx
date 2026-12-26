import type { ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { openAtOnce } from '../personal-sync/pages'
import { BringPage } from './BringPage'
import { followChanges, sync } from './sync'
import { SyncPanel } from './SyncPanel'

export const AccountPanel: ComponentType | undefined = SyncPanel

/** Runs before the app reads anything. Answers true when another page took the place of the app. */
export async function openPersonal(root: HTMLElement) {
  if (new URLSearchParams(window.location.search).has('add')) {
    await sync.open()
    createRoot(root).render(<BringPage />)
    return true
  }
  await openAtOnce(sync, () => {
    followChanges()
    sync.start()
  })
  return false
}
