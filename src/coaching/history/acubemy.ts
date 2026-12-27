import { ollCases, pllCases } from '../../domain/algorithmCatalogue'
import type { SolveKind } from '../../domain/solveKind'
import { faceTurnsOnly } from '../../domain/faceTurnsOnly'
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
  solution?: string
  move_times?: number[] | null
  oll_case_id?: number
  pll_case_name?: string
} & { [K in `${PhaseKey}_time` | `${PhaseKey}_recognition_time` | `${PhaseKey}_execution_time`]?: number } & { [K in `${PhaseKey}_moves`]?: string[] }

/** `rebuilt` are the solves whose turns were worked out from the plain solution, because the file has no raw data. */
export type ImportedHistory = { solves: SolveRecord[]; stages: StageRecord[]; skipped: number; rebuilt: Set<string> }

const PHASES: Array<[PhaseKey, string]> = [
  ['cross', 'Cross'], ['f2l_pair1', 'F2L 1'], ['f2l_pair2', 'F2L 2'], ['f2l_pair3', 'F2L 3'], ['f2l_pair4', 'F2L 4'], ['oll', 'OLL'], ['pll', 'PLL']
]
const STOP_MS = 500
/** Said by a solve whose turns were worked out from the plain solution, so that raw ones can still take their place. */
export const REBUILT = 'imported from acubemy, turns worked out from the solution'
/** Between the two quarters of a half turn: the middle value of 3,978 solves with raw data. */
const QUARTER_MS = 135
const OTHER_PRACTICE = /\b(bld|blind(fold(ed)?)?|feet)\b/i
const kindOfSession = (name = ''): SolveKind => (/\b(oh|one.?hand(ed)?)\b/i.test(name) ? 'one-handed' : /\bslow\b/i.test(name) ? 'slow' : 'default')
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

type Turns = { moves: string[]; offsets: number[] }

function rawTurns(row: AcubemyRow): Turns | undefined {
  const moves = row.raw_solution?.trim().split(/\s+/).filter(Boolean) ?? []
  const offsets = row.raw_timestamps ?? []
  return moves.length && moves.length === offsets.length ? { moves, offsets } : undefined
}

/** The quarter turns a cube would have reported for the solution as acubemy writes it, with one time for each entry. */
function plainTurns(row: AcubemyRow): Turns | undefined {
  const written = row.solution?.trim().split(/\s+/).filter(Boolean) ?? []
  const times = row.move_times ?? []
  if (!written.length || written.length !== times.length) return undefined
  const moves: string[] = []
  const offsets: number[] = []
  let hold = ''
  for (const [index, entry] of written.entries()) {
    const several = /^(.)([2-9])('?)$/.exec(entry)
    const count = Number(several?.[2] ?? 1)
    const before = offsets.at(-1) ?? 0
    for (let left = count - 1; left >= 0; left -= 1) {
      const turned = faceTurnsOnly(several ? several[1] + several[3] : entry, hold)
      hold = turned.rotation
      const at = Math.round(times[index] - Math.min(left * QUARTER_MS, (left * (times[index] - before)) / count))
      moves.push(...turned.moves)
      offsets.push(...turned.moves.map(() => at))
    }
  }
  return { moves, offsets }
}

function convert(row: AcubemyRow): { solve: SolveRecord; stages: StageRecord[]; isRebuilt: boolean } | undefined {
  const raw = rawTurns(row)
  const { moves, offsets } = raw ?? plainTurns(row) ?? { moves: [], offsets: [] }
  const endedAt = Date.parse(row.date)
  if (!moves.length || !Number.isFinite(endedAt) || !(row.total_time > 0)) return undefined
  const id = `acubemy-${row.solve_id}`
  const solve: SolveRecord = {
    id,
    sessionId: kindOfSession(row.session_name),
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
    verificationDetail: raw ? 'imported from acubemy' : REBUILT
  }
  if (row.analysis_type !== 'CFOP' || row.cross_time === undefined) return { solve, stages: [], isRebuilt: !raw }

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
  return { solve, stages, isRebuilt: !raw }
}

export function importAcubemyRows(rows: AcubemyRow[]): ImportedHistory {
  const solves: SolveRecord[] = []
  const stages: StageRecord[] = []
  const rebuilt = new Set<string>()
  let skipped = 0
  for (const row of rows) {
    const converted = OTHER_PRACTICE.test(row.session_name ?? '') ? undefined : convert(row)
    if (!converted) { skipped += 1; continue }
    solves.push(converted.solve)
    stages.push(...converted.stages)
    if (converted.isRebuilt) rebuilt.add(converted.solve.id)
  }
  return { solves, stages, skipped, rebuilt }
}
