import type { StageRecord } from './models'
import type { StageVerdict } from './solveVerdict'

export type Badge = { label: string; tone: 'green' | 'amber' | 'blue' }

export function badgeFor(stage: StageRecord, verdict?: StageVerdict): Badge | undefined {
  if (stage.moveCount === 0) return undefined
  // A long look before the first turn is no fumble.
  if (stage.longestPauseMs !== undefined && stage.longestPauseMs >= 1000 && stage.longestPauseMs > (stage.recognitionMs ?? 0)) return { label: 'Fumble', tone: 'amber' }
  if (stage.optimalMoveCount !== undefined && stage.moveCount > 0 && (stage.turns ?? stage.moveCount) <= stage.optimalMoveCount) return { label: 'Optimal', tone: 'green' }
  if (verdict?.turnDeltaMs !== undefined && verdict.usualMs !== undefined && stage.executionMs !== undefined && verdict.turnDeltaMs <= -0.25 * (stage.executionMs - verdict.turnDeltaMs)) return { label: 'Speedy', tone: 'blue' }
  return undefined
}
