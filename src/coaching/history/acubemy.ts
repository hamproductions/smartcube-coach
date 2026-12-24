import { ollCases, pllCases } from '../../domain/algorithmCatalogue'
import { IMPORTED_ANALYSIS, type SolveRecord, type StageRecord } from '../../domain/models'

type PhaseKey = 'cross' | 'f2l_pair1' | 'f2l_pair2' | 'f2l_pair3' | 'f2l_pair4' | 'oll' | 'pll'

export type AcubemyRow = {
  solve_id: number | string
  date: string
  total_time: number
  scramble: string
  session_name?: string
  analysis_type?: string
  raw_solution?: string
  raw_timestamps?: number[] | null
  oll_case_id?: number
  pll_case_name?: string
} & { [K in `${PhaseKey}_time` | `${PhaseKey}_recognition_time` | `${PhaseKey}_execution_time`]?: number } & { [K in `${PhaseKey}_moves`]?: string[] }

export type ImportedHistory = { solves: SolveRecord[]; stages: StageRecord[]; skipped: number }

const PHASES: Array<[PhaseKey, string]> = [
  ['cross', 'Cross'], ['f2l_pair1', 'F2L 1'], ['f2l_pair2', 'F2L 2'], ['f2l_pair3', 'F2L 3'], ['f2l_pair4', 'F2L 4'], ['oll', 'OLL'], ['pll', 'PLL']
]
const STOP_MS = 500
const OTHER_PRACTICE = /\b(oh|one.?hand(ed)?|slow|bld|blind(fold(ed)?)?|feet)\b/i
const ollById = new Map(ollCases.map((entry) => [entry.id, entry]))
const pllByName = new Map(pllCases.map((entry) => [entry.name.replace(/\s*perm$/i, '').toLowerCase(), entry]))

export function parseAcubemyExport(value: unknown): AcubemyRow[] | undefined {
  const rows = Array.isArray(value) ? value : value && typeof value === 'object' ? Object.values(value).find(Array.isArray) : undefined
  if (!rows?.length) return undefined
  const first = rows[0] as Partial<AcubemyRow>
  return first && 'solve_id' in first && 'scramble' in first && 'total_time' in first ? rows as AcubemyRow[] : undefined
}

function caseOf(row: AcubemyRow, phase: PhaseKey) {
  if (phase === 'oll' && row.oll_case_id !== undefined) {
    if (row.oll_case_id < 0) return { id: 'oll-skip', name: 'OLL skip' }
    return ollById.get(`oll-${String(row.oll_case_id + 1).padStart(2, '0')}`)
  }
  if (phase === 'pll' && row.pll_case_name) {
    return pllByName.get(row.pll_case_name.toLowerCase()) ?? { id: 'pll-skip', name: 'PLL skip' }
  }
  return undefined
}

function convert(row: AcubemyRow): { solve: SolveRecord; stages: StageRecord[] } | undefined {
  const moves = row.raw_solution?.trim().split(/\s+/).filter(Boolean) ?? []
  const offsets = row.raw_timestamps ?? []
  const endedAt = Date.parse(row.date)
  if (!moves.length || moves.length !== offsets.length || !Number.isFinite(endedAt) || !(row.total_time > 0)) return undefined
  const id = `acubemy-${row.solve_id}`
  const solve: SolveRecord = {
    id,
    sessionId: 'default',
    puzzle: '3x3x3',
    scramble: row.scramble,
    scrambleGenerator: 'acubemy',
    startedAt: endedAt - row.total_time,
    endedAt,
    penalty: 'none',
    analysisVersion: IMPORTED_ANALYSIS,
    rawEventIds: [],
    moves,
    moveOffsetsMs: offsets,
    source: 'acubemy',
    stateVerified: false,
    verificationDetail: 'imported from acubemy'
  }
  if (row.analysis_type !== 'CFOP' || row.cross_time === undefined) return { solve, stages: [] }

  const stages: StageRecord[] = []
  let boundary = 0
  let next = 0
  for (const [phase, name] of PHASES) {
    boundary += row[`${phase}_time`] ?? 0
    const start = next
    while (next < offsets.length && offsets[next] <= boundary + 1) next += 1
    if (phase === 'pll') next = offsets.length
    const gaps = offsets.slice(start, next).map((at, index) => (start + index === 0 ? 0 : at - offsets[start + index - 1]))
    const known = caseOf(row, phase)
    const executionMs = row[`${phase}_execution_time`]
    stages.push({
      id: `${id}:${name.toLowerCase().replaceAll(' ', '-')}`,
      solveId: id,
      method: 'CFOP',
      name,
      startEvent: start,
      firstMoveEvent: start,
      endEvent: Math.max(start, next - 1),
      recognitionMs: row[`${phase}_recognition_time`] ?? 0,
      executionMs,
      moveCount: next - start,
      rotationCount: (row[`${phase}_moves`] ?? []).filter((move) => /^[xyz]/.test(move)).length,
      pauseCount: gaps.filter((gap) => gap >= STOP_MS).length,
      longestPauseMs: gaps.length ? Math.max(...gaps) : 0,
      tps: executionMs ? (next - start) / (executionMs / 1000) : undefined,
      caseId: known?.id,
      caseName: known?.name,
      confidence: 1,
      notation: row[`${phase}_moves`]?.join(' ')
    })
  }
  return { solve, stages }
}

export function importAcubemyRows(rows: AcubemyRow[]): ImportedHistory {
  const solves: SolveRecord[] = []
  const stages: StageRecord[] = []
  let skipped = 0
  for (const row of rows) {
    const converted = OTHER_PRACTICE.test(row.session_name ?? '') ? undefined : convert(row)
    if (!converted) { skipped += 1; continue }
    solves.push(converted.solve)
    stages.push(...converted.stages)
  }
  return { solves, stages, skipped }
}
