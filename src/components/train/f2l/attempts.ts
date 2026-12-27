import { gradeFreePair, type FreePairPrompt } from '../../../domain/freePair'
import { createId } from '../../../domain/ids'
import type { TrainerAttempt } from '../../../domain/models'

const sessionId = () => `trainer-${new Date().toISOString().slice(0, 10)}`

export function freePairCaseId(prompt: FreePairPrompt) {
  return `free-pair-${prompt.caseName.toLowerCase()}-${prompt.slot.toLowerCase()}`
}

export function freePairAttempt(prompt: FreePairPrompt, answer: number, startedAt: number, endedAt: number, input: TrainerAttempt['input']): TrainerAttempt {
  const success = gradeFreePair(prompt, answer)
  const caseId = freePairCaseId(prompt)
  const working = prompt.options.filter((_, index) => gradeFreePair(prompt, index))
  return {
    id: createId(),
    sessionId: sessionId(),
    caseId,
    caseVersion: 1,
    family: 'free-pair',
    protocol: 'multiple-choice',
    curriculumMode: 'drill',
    setup: { seed: prompt.seed, generatorId: 'solved-no-free-pair', generatorVersion: '2', caseId, scramble: prompt.setup, constraintHash: prompt.options.join(':') },
    input,
    startedAt,
    endedAt,
    phaseEvents: [{ phase: 'prompt', at: startedAt, source: 'system' }, { phase: 'grading', at: endedAt, source: 'user' }],
    totalMs: endedAt - startedAt,
    outcome: success ? 'success' : 'incorrect',
    answer: prompt.options[answer],
    expectedAnswer: working.join(' | '),
    answerCorrect: success,
    hintEvents: [],
    wrongMoves: 0,
    divergenceCount: 0,
    correctionMoveCount: 0,
    rawEventIds: [],
    targetSatisfied: success,
    dataQuality: { completeMoveStream: true, setupVerifiedByState: true, packetLossSuspected: false, timingUsable: true, notes: [`solved.no free-pair rule, ${prompt.mode} mode`] },
    schemaVersion: 1
  }
}
