import type { SmartCubeCoachBackup } from '../domain/models'
import { browserPlatform } from '../personal-sync/browser'
import { createSync, type Json } from '../personal-sync'
import { onRecordChange } from '../storage/changes'
import { downloadBackup, exportAllData } from '../storage/transfer'
import { collections, fromBackup, isSyncedSetting } from './collections'

export const APP = 'smartcube-coach'
export const PUBLIC_COPY = import.meta.env.VITE_PUBLIC_COPY ?? 'https://hamproductions.github.io/smartcube-coach/'

export const sync = createSync({
  collections,
  platform: browserPlatform(APP),
  backup: async () => downloadBackup(await exportAllData())
})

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

export async function addBackup({ backup, choices }: Handover) {
  if (backup?.format !== 'smartcube-coach-backup' || !Array.isArray(backup.solves)) throw new Error('That is not a Smartcube Coach backup')
  for (const [name, records] of fromBackup(backup, choices)) await sync.adopt(name, records)
}
