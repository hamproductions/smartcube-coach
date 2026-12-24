import type { RecordedSolve } from '../../device/recordCapture'

export type Provenance = 'cube' | 'replay' | 'simulator'
export type CaptureInfo = {
  captureId: string
  range: { start: number; end: number }
  provenance: Provenance | 'mixed'
  routed: boolean
}

const LONG_PAUSE_MS = 500
const STAGE_SUM_TOLERANCE_MS = 250

export type SolveSummary = {
  solveId: string
  captureId?: string
  source: Provenance | 'mixed' | 'unknown'
  routed?: boolean
  startedAt: number
  totalMs: number
  penalty: string
  moves: number
  tps?: number
  stages: Array<{
    name: string
    recognitionMs?: number
    executionMs?: number
    moveCount: number
    pauseCount?: number
    rotationCount: number
    caseName?: string
    longestPauseMs?: number
  }>
  pausesOverHalfSecondMs: number
  longestPauses: Array<{ afterMove: string; beforeMove: string; ms: number }>
  issues: string[]
}

export type SolvePayload = {
  format: 'smartcube-coach-solve'
  version: 1
  sessionId: string
  captureId?: string
  provenance: Provenance | 'mixed' | 'unknown'
  routed?: boolean
  startAlg?: string
  route?: string
  scramble: string
  eventRange: { start: number; end: number }
  solve: RecordedSolve['record']
  stages: RecordedSolve['stages']
  moveEvents: RecordedSolve['completed']['events']
  summary: SolveSummary
}

export function buildSolvePayload(
  sessionId: string,
  recorded: RecordedSolve,
  capture: CaptureInfo | undefined
): SolvePayload {
  const { record, stages, completed } = recorded
  const totalMs = completed.endedAt - completed.startedAt
  const issues: string[] = []
  const eventRange = capture?.range
  const provenance = capture?.provenance ?? 'unknown'
  if (!eventRange) issues.push('raw packet range unknown for this solve')
  else if (eventRange.end === eventRange.start) issues.push('no raw packets stored for this solve')
  if (provenance !== 'cube') issues.push(`not a fresh live cube solve (${provenance})`)

  const gaps = completed.events.slice(1).map((entry, index) => ({
    afterMove: completed.events[index].move,
    beforeMove: entry.move,
    ms: entry.timestamp - completed.events[index].timestamp
  }))
  if (gaps.some((gap) => gap.ms < 0)) issues.push('move timestamps run backwards')
  if (completed.events.length !== completed.moves.length) issues.push('move events and moves differ in length')
  if (!record.stateVerified) issues.push('state not verified')

  const stageTimeMs = stages.reduce((sum, stage) => sum + (stage.recognitionMs ?? 0) + (stage.executionMs ?? 0), 0)
  if (stages.length === 0) issues.push('no stages segmented')
  else if (Math.abs(stageTimeMs - totalMs) > STAGE_SUM_TOLERANCE_MS) issues.push(`stage times sum to ${stageTimeMs} ms, solve took ${totalMs} ms`)

  const summary: SolveSummary = {
    solveId: record.id,
    captureId: capture?.captureId,
    source: provenance,
    routed: capture?.routed,
    startedAt: record.startedAt,
    totalMs,
    penalty: record.penalty,
    moves: completed.moves.length,
    tps: totalMs > 0 ? Number((completed.moves.length / (totalMs / 1000)).toFixed(2)) : undefined,
    stages: [...stages].sort((left, right) => left.startEvent - right.startEvent).map((stage) => ({
      name: stage.name,
      recognitionMs: stage.recognitionMs,
      executionMs: stage.executionMs,
      moveCount: stage.moveCount,
      pauseCount: stage.pauseCount,
      rotationCount: stage.rotationCount,
      caseName: stage.caseName,
      longestPauseMs: stage.longestPauseMs
    })),
    pausesOverHalfSecondMs: gaps.filter((gap) => gap.ms > LONG_PAUSE_MS).reduce((sum, gap) => sum + gap.ms, 0),
    longestPauses: [...gaps].sort((left, right) => right.ms - left.ms).slice(0, 3),
    issues
  }

  return {
    format: 'smartcube-coach-solve',
    version: 1,
    sessionId,
    captureId: capture?.captureId,
    provenance,
    routed: capture?.routed,
    startAlg: completed.startAlg,
    route: completed.route,
    scramble: completed.scramble,
    eventRange: eventRange ?? { start: 0, end: 0 },
    solve: provenance === 'cube' || provenance === 'replay' || provenance === 'simulator' ? { ...record, source: provenance } : record,
    stages,
    moveEvents: completed.events,
    summary
  }
}
