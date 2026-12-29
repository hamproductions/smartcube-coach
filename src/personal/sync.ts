import type { AlgorithmRecord, SmartCubeCoachBackup, SolveRecord } from '../domain/models'
import type { Collection, Json } from '../personal-sync'
import { createDirect } from '../personal-sync/direct'
import { isCubeConnected } from '../device/CubeConnection'
import { announceSolveUpdated } from '../device/recordCapture'
import { onRecordChange } from '../storage/changes'
import { repositories } from '../storage/database'
import { parseRoute } from '../app/route'
import { createAccount } from '../personal-sync/pages'
import { collections, fromBackup, isSyncedSetting } from './collections'
import { createPhoneAccount } from './phoneAccount'

const APP = 'smartcube-coach'
const ACCOUNT = import.meta.env.VITE_PERSONAL_ORIGIN ?? 'https://personal.ham-san.net'

const onApplied = (collection: string, ids: string[]) => {
  if (collection === 'solves') void showNewer(ids).catch(() => undefined)
}

const phone = globalThis.cubeCoachPhone
export const phoneAccount = phone && createPhoneAccount({ app: APP, server: ACCOUNT, phone, collections, onApplied, isInUse: isCubeConnected })

/** The public page and the phone app sync with a token of their own. The copy on the owner's server is signed in already. */
export const direct = import.meta.env.VITE_PERSONAL ? undefined : phoneAccount ?? createDirect({
  app: APP,
  publicUrl: import.meta.env.VITE_PUBLIC_COPY ?? 'https://hamproductions.github.io/smartcube-coach/',
  server: ACCOUNT,
  collections,
  onApplied,
  isInUse: isCubeConnected
})
const account = direct ?? createAccount({ app: APP, collections, onApplied })

export const sync = account.sync
export const accountPage = `${direct ? ACCOUNT : ''}/account/`

/** Runs before the app reads anything. Answers true when the browser leaves to connect. */
export async function openPersonal() {
  if (phoneAccount && direct) return phoneAccount.open(followChanges)
  let isFollowing = false
  const follow = () => {
    if (!isFollowing) followChanges()
    isFollowing = true
  }
  const isLeaving = await account.open(() => {
    try { localStorage.setItem(BEFORE, 'yes') } catch { /* Then only the next full comparison finds what was deleted. */ }
    follow()
    sync.start()
  })
  if (!isLeaving && direct && wasConnected()) follow()
  return isLeaving
}

/** Lists read everything again on one notice, so a large download sends only one. An open solve gets its own. */
async function showNewer(ids: string[]) {
  const open = parseRoute(window.location.hash).detail
  const solve = await repositories.solves.get(open && ids.includes(open) ? open : ids[0])
  if (solve) announceSolveUpdated(solve)
}

/** A browser that was connected once goes on noting its changes while it is signed out, so that the next sign-in sends them. */
const BEFORE = `personal-sync:${APP}:before`
const wasConnected = () => {
  try { return localStorage.getItem(BEFORE) !== null } catch { return false }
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
const isSolve = ({ scramble, startedAt, endedAt, moves }: SolveRecord) => typeof scramble === 'string' && typeof startedAt === 'number' && typeof endedAt === 'number' && Array.isArray(moves)

/**
 * Checks the whole file before anything is written. Records are only added: one that is here stays exactly as it is, except a case
 * that is still as the app made it. Nothing is sent anywhere unless this device is connected to the account.
 */
export async function addBackup({ backup, choices }: Handover) {
  if (backup?.format !== 'smartcube-coach-backup') throw new Error('That is not a Smart Cube Coach backup. Choose another file')
  const isWhole = LISTS.every((name) => Array.isArray(backup[name]) && (backup[name] as unknown[]).every(hasId))
    && backup.solves.every(isSolve) && Array.isArray(backup.settings) && backup.settings.every((record) => typeof record?.key === 'string')
  if (!isWhole) throw new Error('This backup is damaged. Nothing was changed')
  const isUntouched = await (await import('./untouchedCases')).untouchedCases()
  for (const [name, records] of fromBackup(backup, choices)) {
    const collection: Collection = collections[name]
    for (const [id, content] of records) {
      await collection.replace(id, (current) => (current === undefined || (name === 'algorithms' && isUntouched(current as AlgorithmRecord)) ? { write: content } : undefined))
    }
  }
  if (direct && !direct.isConnected()) return
  sync.compareSoon()
  void sync.syncNow()
}
