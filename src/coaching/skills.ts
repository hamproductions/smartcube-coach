import type { TrainerAttempt } from '../domain/models'
import { isClean } from './mastery'

export type SkillId = 'cross' | 'flow'
export type Rung = { id: string; skill: SkillId; pairs: number; maxStops: number; maxExtraTurns?: number; title: string; rule: string; how: string[] }

export const RUNG_NEED = 8
export const RUNG_OF = 10

export const RUNGS: Record<SkillId, Rung[]> = {
  cross: [
    { id: 'coach:cross-1', skill: 'cross', pairs: 0, maxStops: 1, title: 'Cross with one stop at most', rule: 'Plan the cross until you can say every turn. Then go.', how: ['Find the four cross edges before anything else.', 'Put two of them in with one move if you can.', 'Say the turns in order. If you get stuck at turn three, keep looking instead of starting.'] },
    { id: 'coach:cross-2', skill: 'cross', pairs: 0, maxStops: 0, title: 'Cross in one go', rule: 'Say the whole cross in your head, then turn it without a stop. Your first turn covers the cube.', how: ['Plan it to the last edge.', 'The cube is covered from your first turn on.', 'When it shows itself again, the plan was not finished.'] },
    { id: 'coach:cross-3', skill: 'cross', pairs: 0, maxStops: 0, maxExtraTurns: 1, title: 'Short cross in one go', rule: 'No stop, and at most one turn more than the shortest cross.', how: ['Look for two edges that move together.', 'Try solving them out of place first and fixing the bottom layer last.', 'When yours was longer, watch the short one play.'] }
  ],
  flow: [
    { id: 'coach:flow-1', skill: 'flow', pairs: 1, maxStops: 0, title: 'Cross into the first pair', rule: 'Find one corner and its edge before you start. Go as slowly as you like, but do not stop after the cross.', how: ['Plan the cross first, then find one corner and its edge.', 'Follow those two through the cross in your head.', 'The moment the last cross edge lands, your hands go on to that pair.'] },
    { id: 'coach:flow-2', skill: 'flow', pairs: 2, maxStops: 0, title: 'Two pairs without a stop', rule: 'While your hands do pair one, look for pair two. Go as slowly as you need, without stopping.', how: ['Your hands know pair one. Do not watch it.', 'Look for a corner with the cross colour on top first, then its edge.', 'Turn slower until you never have to wait for your eyes.'] },
    { id: 'coach:flow-3', skill: 'flow', pairs: 3, maxStops: 0, title: 'Three pairs without a stop', rule: 'Never watch the pair you are putting in. Your eyes are already on the next one.', how: ['Look at the slots that are still open, not at the one you are filling.', 'Do not rotate the cube to look. Tilt it.', 'If you stop, the pair before it was too fast.'] },
    { id: 'coach:flow-4', skill: 'flow', pairs: 4, maxStops: 0, title: 'All of F2L without a stop', rule: 'Pick a pace you can hold through all four pairs.', how: ['Same slow pace from the first turn to the last.', 'The last pair is the easiest to find. Keep it from becoming a sprint.', 'Finish by seeing the edges on top before the pair is in.'] }
  ]
}

/** Old reps fall out of the window, so this can be more than the clean ones still missing. */
export function cleanToPass(recent: boolean[]) {
  let window = recent.slice(-RUNG_OF)
  let added = 0
  while (window.filter(Boolean).length < RUNG_NEED) {
    window = [...window, true].slice(-RUNG_OF)
    added += 1
  }
  return added
}

export type SkillProgress = { skill: SkillId; rung: Rung; index: number; recent: boolean[]; clean: number; finished: boolean; lastAt?: number }

export function skillProgress(skill: SkillId, attempts: TrainerAttempt[]): SkillProgress {
  const rungs = RUNGS[skill]
  const mine = attempts.filter((attempt) => rungs.some((rung) => rung.id === attempt.caseId)).sort((left, right) => (left.recordedAt ?? 0) - (right.recordedAt ?? 0))
  let index = 0
  let recent: boolean[] = []
  let finished = false
  for (const attempt of mine) {
    if (attempt.caseId !== rungs[index].id) continue
    recent = [...recent, isClean(attempt)].slice(-RUNG_OF)
    if (recent.filter(Boolean).length < RUNG_NEED) continue
    if (index === rungs.length - 1) { finished = true; continue }
    index += 1
    recent = []
  }
  return { skill, rung: rungs[index], index, recent, clean: recent.filter(Boolean).length, finished, lastAt: mine.at(-1)?.recordedAt }
}
