import type { SolveKind } from '../domain/solveKind'
import { announceSolveUpdated } from '../device/recordCapture'
import { updateSolve } from './database'

/** Puts solves with another kind. Nothing else about them changes. */
export async function moveSolves(ids: string[], to: SolveKind) {
  let last
  for (const id of ids) last = await updateSolve(id, (solve) => ({ ...solve, sessionId: to })) ?? last
  if (last) announceSolveUpdated(last)
}
