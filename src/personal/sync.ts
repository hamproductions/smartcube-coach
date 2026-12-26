import type { SmartCubeCoachBackup } from '../domain/models'
import { browserPlatform } from '../personal-sync/browser'
import { createSync, type Json } from '../personal-sync'
import { announceSolveUpdated } from '../device/recordCapture'
import { onRecordChange } from '../storage/changes'
import { repositories } from '../storage/database'
import { downloadBackup, exportAllData } from '../storage/transfer'
import { parseRoute } from '../app/route'
import { isSent } from '../personal-sync/pages'
import { collections, fromBackup, isSyncedSetting } from './collections'

export const APP = 'smartcube-coach'
export const PUBLIC_COPY = import.meta.env.VITE_PUBLIC_COPY ?? 'https://hamproductions.github.io/smartcube-coach/'

export const sync = createSync({
  collections,
  platform: browserPlatform(APP),
  backup: async () => downloadBackup(await exportAllData()),
  onApplied: (collection, ids) => {
    if (collection === 'solves') void showNewer(ids).catch(() => undefined)
  }
})

/** Lists read everything again on one notice, so a large download sends only one. An open solve gets its own. */
async function showNewer(ids: string[]) {
  const open = parseRoute(window.location.hash).detail
  const solve = await repositories.solves.get(open && ids.includes(open) ? open : ids[0])
  if (solve) announceSolveUpdated(solve)
}

const PLAIN = new Set(['attempts', 'sessions', 'algorithms', 'studies', 'revisions'])

export function followChanges() {
  onRecordChange((store, id, removed) => {
    const report = removed ? sync.removed : sync.touch
    if (store === 'solves') {
      report('solves', id)
      report('recordings', id)
    } else if (PLAIN.has(store) || (store === 'settings' && isSyncedSetting(id))) report(store, id)
  })
}

export type Handover = { backup: SmartCubeCoachBackup; choices?: Array<[string, Json]> }

const LISTS = ['solves', 'stages', 'attempts', 'algorithms', 'studies', 'revisions'] as const
const hasId = (record: unknown) => typeof (record as { id?: unknown } | null)?.id === 'string'

/** Checks the whole file before anything is written. Records are only added, so a closed window leaves nothing half replaced. */
export async function addBackup({ backup, choices }: Handover) {
  if (backup?.format !== 'smartcube-coach-backup') throw new Error('That is not a Smartcube Coach backup')
  const isWhole = LISTS.every((name) => Array.isArray(backup[name]) && (backup[name] as unknown[]).every(hasId))
    && Array.isArray(backup.settings) && backup.settings.every((record) => typeof record?.key === 'string')
  if (!isWhole) throw new Error('This backup is damaged. Nothing was changed')
  for (const [name, records] of fromBackup(backup, choices)) await sync.adopt(name, records)
  await sync.syncNow()
  return isSent(sync)
}
