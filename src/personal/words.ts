import type { Status } from '../personal-sync'

const count = (value: number) => value.toLocaleString('en-US')

export function sayPhase({ phase, done, total, waiting, message }: Status) {
  const progress = total ? ` ${count(done)} of ${count(total)}` : ''
  const unsent = waiting ? ` ${count(waiting)} ${waiting === 1 ? 'change waits' : 'changes wait'} on this device.` : ''
  switch (phase) {
    case 'checking': return 'Comparing this device with your account'
    case 'sending': return `Sending${progress}`
    case 'receiving': return `Receiving${progress}`
    case 'offline': return `Not connected.${unsent} Syncing will resume by itself`
    case 'signed-out': return `Signed out.${unsent} Everything still works on this device`
    case 'full':
    case 'failed': return message ?? 'The last sync did not finish. Press Sync now'
    case 'idle': return waiting ? `Up to date, except for${unsent.replace(' wait on', ' waiting on').replace(' waits on', ' waiting on')}` : 'Up to date'
  }
}

export function sayWhen(at: number | undefined, now = Date.now()) {
  if (at === undefined) return 'Not synced yet'
  const minutes = Math.floor((now - at) / 60_000)
  if (minutes < 1) return 'Last synced just now'
  if (minutes < 60) return `Last synced ${minutes} min ago`
  return `Last synced ${new Date(at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`
}
