import type { SmartCubeCoachBackup } from '../domain/models'
import type { Json } from '../personal-sync'
import { createDirect } from '../personal-sync/direct'
import { announceSolveUpdated } from '../device/recordCapture'
import { onRecordChange } from '../storage/changes'
import { repositories } from '../storage/database'
import { parseRoute } from '../app/route'
import { createAccount, isSent } from '../personal-sync/pages'
import { collections, fromBackup, isSyncedSetting } from './collections'
import { createPhoneAccount } from './phoneAccount'

const APP = 'smartcube-coach'
const ACCOUNT = import.meta.env.VITE_PERSONAL_ORIGIN ?? 'https://personal.ham-san.net'

const onApplied = (collection: string, ids: string[]) => {
  if (collection === 'solves') void showNewer(ids).catch(() => undefined)
}

const phone = globalThis.cubeCoachPhone
export const phoneAccount = phone && createPhoneAccount({ app: APP, server: ACCOUNT, phone, collections, onApplied })

/** The public page and the phone app sync with a token of their own. The copy on the owner's server is signed in already. */
export const direct = import.meta.env.VITE_PERSONAL ? undefined : phoneAccount ?? createDirect({
  app: APP,
  publicUrl: import.meta.env.VITE_PUBLIC_COPY ?? 'https://hamproductions.github.io/smartcube-coach/',
  server: ACCOUNT,
  collections,
  onApplied
})
const account = direct ?? createAccount({ app: APP, collections, onApplied })

export const sync = account.sync
export const accountPage = `${direct ? ACCOUNT : ''}/account/`

/** Runs before the app reads anything. Answers true when the browser leaves to connect. */
export const openPersonal = () => phoneAccount && direct ? phoneAccount.open(followChanges) : account.open(() => {
  followChanges()
  sync.start()
})

/** Lists read everything again on one notice, so a large download sends only one. An open solve gets its own. */
async function showNewer(ids: string[]) {
  const open = parseRoute(window.location.hash).detail
  const solve = await repositories.solves.get(open && ids.includes(open) ? open : ids[0])
  if (solve) announceSolveUpdated(solve)
}

const PLAIN = new Set(['attempts', 'sessions', 'algorithms', 'studies', 'revisions'])

function followChanges() {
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
