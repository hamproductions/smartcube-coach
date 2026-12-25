import type { AlgorithmRecord, TrainerAttempt } from '../../domain/models'
import { createId } from '../../domain/ids'
import type { RepResult } from './engine'

type Rep = { result: RepResult; record?: AlgorithmRecord; scramble: string; moves: string[]; readyAt: number; startedAt: number; endedAt: number }

export function repAttempt({ result, record, scramble, moves, readyAt, startedAt, endedAt }: Rep): TrainerAttempt {
  const recognitionMs = startedAt - readyAt
  const executionMs = endedAt - startedAt
  return {
    id: createId(),
    sessionId: `coach-${new Date(result.at).toISOString().slice(0, 10)}`,
    caseId: result.caseId,
    caseVersion: 1,
    algorithmVariantId: record?.id,
    family: !record ? 'inspection' : result.caseId === record.id ? 'algorithm' : 'recognition',
    protocol: record ? 'state-success' : 'inspection-execution',
    curriculumMode: 'drill',
    setup: { seed: result.id, generatorId: 'coach-session', generatorVersion: '1', caseId: result.caseId, scramble, constraintHash: result.caseId },
    input: 'smart-cube',
    startedAt: readyAt,
    endedAt,
    recordedAt: result.at,
    phaseEvents: [{ phase: 'prompt', at: readyAt, source: 'system' }, { phase: 'first-turn', at: startedAt, source: 'cube' }, { phase: 'done', at: endedAt, source: 'cube' }],
    recognitionMs,
    executionMs,
    totalMs: recognitionMs + executionMs,
    outcome: 'success',
    answer: moves.join(' ') || undefined,
    expectedAnswer: record?.algorithm,
    hintEvents: [],
    clean: result.clean,
    stops: result.stops,
    wrongMoves: 0,
    divergenceCount: 0,
    correctionMoveCount: 0,
    rawEventIds: [],
    targetSatisfied: result.clean,
    dataQuality: { completeMoveStream: true, setupVerifiedByState: true, packetLossSuspected: false, timingUsable: true, notes: ['Coached session: goal state and stops read from the cube'] },
    schemaVersion: 1
  }
}
