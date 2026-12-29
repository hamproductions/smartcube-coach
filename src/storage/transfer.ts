import { localDay } from '../domain/localDay'
import type { SmartCubeCoachBackup } from '../domain/models'
import { kindOf } from '../domain/solveKind'
import { exportCsTimerCsv, importCsTimerCsv } from '../domain/csTimerFormat'
import { clearDatabase, repositories } from './database'

export async function exportAllData(): Promise<SmartCubeCoachBackup> {
  const [
    rawEvents,
    solves,
    stages,
    findings,
    attempts,
    algorithms,
    studies,
    revisions,
    metrics,
    prescriptions,
    transfers,
    settings,
    meta,
    sessions
  ] = await Promise.all([
    repositories.rawEvents.all(),
    repositories.solves.all(),
    repositories.stages.all(),
    repositories.findings.all(),
    repositories.attempts.all(),
    repositories.algorithms.all(),
    repositories.studies.all(),
    repositories.revisions.all(),
    repositories.metrics.all(),
    repositories.prescriptions.all(),
    repositories.transfers.all(),
    repositories.settings.all(),
    repositories.meta.all(),
    repositories.sessions.all()
  ])

  return {
    format: 'smartcube-coach-backup',
    exportVersion: 1,
    schemaVersion: 4,
    analysisVersion: '1',
    exportedAt: Date.now(),
    rawEvents,
    solves,
    stages,
    findings,
    attempts,
    algorithms,
    studies,
    revisions,
    metrics,
    prescriptions,
    transfers,
    settings,
    meta,
    sessions
  }
}

export async function importAllData(backup: SmartCubeCoachBackup) {
  if (backup.format !== 'smartcube-coach-backup' || backup.exportVersion !== 1 || backup.schemaVersion !== 4 || backup.analysisVersion !== '1') {
    throw new Error('This backup is from another version of Smart Cube Coach. Update the app and try again.')
  }

  await clearDatabase()
  await Promise.all([
    ...backup.rawEvents.map(repositories.rawEvents.put),
    ...backup.solves.map(repositories.solves.put),
    ...backup.stages.map(repositories.stages.put),
    ...backup.findings.map(repositories.findings.put),
    ...backup.attempts.map(repositories.attempts.put),
    ...backup.algorithms.map(repositories.algorithms.put),
    ...backup.studies.map(repositories.studies.put),
    ...backup.revisions.map(repositories.revisions.put),
    ...backup.metrics.map(repositories.metrics.put),
    ...backup.prescriptions.map(repositories.prescriptions.put),
    ...backup.transfers.map(repositories.transfers.put),
    ...backup.settings.map(repositories.settings.put),
    ...backup.meta.map(repositories.meta.put),
    ...(backup.sessions ?? []).map(repositories.sessions.put)
  ])
}

async function handOver(name: string, text: string, type: string) {
  const save = globalThis.cubeCoachPhone?.save
  if (save) return void await save(name, text, type)
  const url = URL.createObjectURL(new Blob([text], { type }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  URL.revokeObjectURL(url)
}

export const downloadBackup = (backup: SmartCubeCoachBackup) => handOver(`smart-cube-coach-backup-${localDay(backup.exportedAt)}.json`, JSON.stringify(backup, null, 2), 'application/json')

export async function exportSessionAsCsTimerCsv(sessionId: string) {
  const solves = (await repositories.solves.all()).filter((solve) => solve.sessionId === sessionId || kindOf(solve) === sessionId).sort((left, right) => left.endedAt - right.endedAt)
  return exportCsTimerCsv(solves)
}


export async function importSessionFromCsTimerCsv(text: string, sessionId: string) {
  const result = importCsTimerCsv(text, sessionId)
  await Promise.all(result.solves.map(repositories.solves.put))
  return result
}

export const downloadCsTimerCsv = (csv: string, sessionId: string) => handOver(`smart-cube-coach-${sessionId}-cstimer.csv`, csv, 'text/csv')
