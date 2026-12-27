import { analyseSolve } from '../../domain/analyseOffThread'
import { ANALYSIS_VERSION, IMPORTED_ANALYSIS, type SolveRecord, type StageRecord } from '../../domain/models'
import { putHistory, repositories, updateSolve } from '../../storage/database'
import { REBUILT, importAcubemyRows, parseAcubemyExport } from './acubemy'

const IMPORT_KEY = 'coach.history'
const IMPORTED_KEY = 'coach.history.ids'
const LOCAL_HISTORY_URL = '/api/history/acubemy'

/** `added` are the ones that were not here before. */
export type HistoryReceipt = { solves: number; skipped: number; importedAt: number; added?: number }

export async function readHistoryReceipt() {
  return (await repositories.settings.get(IMPORT_KEY))?.value as HistoryReceipt | undefined
}

export async function importHistoryText(text: string): Promise<HistoryReceipt> {
  let parsed: unknown
  try { parsed = JSON.parse(text) } catch { throw new Error('That file is not JSON. Use the JSON export from acubemy.') }
  const rows = parseAcubemyExport(parsed)
  if (!rows) throw new Error('No acubemy solves in that file. Export all solves as JSON and pick that file.')
  const history = importAcubemyRows(rows)
  if (!history.solves.length) throw new Error('None of the solves in that file have recorded moves.')
  const kept = new Map((await repositories.solves.all()).map((solve) => [solve.id, solve]))
  const before = ((await repositories.settings.get(IMPORTED_KEY))?.value ?? []) as string[]
  const settled = new Set([
    ...before.filter((id) => !kept.has(id)),
    ...[...kept.values()].filter((solve) => solve.source === 'acubemy' && solve.analysisVersion !== IMPORTED_ANALYSIS).map((solve) => solve.id)
  ])
  // Raw turns take the place of rebuilt ones, also where the solve was analysed here since.
  const analysedAgain = history.solves.filter(({ id }) => settled.has(id) && !history.rebuilt.has(id) && kept.get(id)?.verificationDetail === REBUILT)
  for (const { id } of analysedAgain) settled.delete(id)
  // Turns worked out from the plain solution never replace the raw ones of an earlier file.
  for (const id of history.rebuilt) if (kept.has(id)) settled.add(id)
  const merged = history.solves.filter((solve) => !settled.has(solve.id)).map((solve) => {
    const own = kept.get(solve.id)
    return own ? { ...solve, penalty: own.penalty, sessionId: own.sessionId, comment: own.comment } : solve
  })
  await putHistory(merged, history.stages.filter((stage) => !settled.has(stage.solveId)))
  const imported = new Set(history.stages.map((stage) => stage.id))
  for (const { id } of analysedAgain) {
    const outdated = (await repositories.stages.forSolve(id)).filter((stage) => !imported.has(stage.id))
    await Promise.all(outdated.map((stage) => repositories.stages.remove(stage.id)))
  }
  await repositories.settings.put({ key: IMPORTED_KEY, value: [...new Set([...before, ...history.solves.map((solve) => solve.id)])] })
  const receipt = { solves: history.solves.length, skipped: history.skipped, importedAt: Date.now(), added: merged.filter((solve) => !kept.has(solve.id)).length }
  await repositories.settings.put({ key: IMPORT_KEY, value: receipt })
  return receipt
}

let reading: Promise<HistoryReceipt | undefined> | undefined

/** Coach, Sheets and Browse can all ask at once on a first visit. They share one reading. */
export function importLocalHistory(): Promise<HistoryReceipt | undefined> {
  reading ??= readLocalHistory().finally(() => { reading = undefined })
  return reading
}

async function readLocalHistory(): Promise<HistoryReceipt | undefined> {
  if (!['127.0.0.1', 'localhost'].includes(globalThis.location?.hostname) || await readHistoryReceipt()) return undefined
  const response = await fetch(LOCAL_HISTORY_URL).catch(() => undefined)
  if (!response?.ok || !response.headers.get('content-type')?.includes('application/json')) return undefined
  return importHistoryText(await response.text())
}

export async function deepenImportedSolve(solve: SolveRecord): Promise<StageRecord[] | undefined> {
  if (solve.analysisVersion !== IMPORTED_ANALYSIS) return undefined
  const events = solve.moves.map((move, index) => ({ move, timestamp: solve.moveOffsetsMs?.[index] ?? index }))
  const fresh = await analyseSolve(solve.scramble, events, solve.id)
  if (!fresh.length) return undefined
  if (!await updateSolve(solve.id, (current) => ({ ...current, analysisVersion: ANALYSIS_VERSION }))) return undefined
  const previous = await repositories.stages.forSolve(solve.id)
  const kept = new Set(fresh.map((stage) => stage.id))
  await Promise.all(previous.filter((stage) => !kept.has(stage.id)).map((stage) => repositories.stages.remove(stage.id)))
  await putHistory([], fresh)
  return fresh
}
