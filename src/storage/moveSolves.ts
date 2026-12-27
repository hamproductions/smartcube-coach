import type { SolveKind } from '../domain/solveKind'
import { announceSolveUpdated } from '../device/recordCapture'
import { updateSolve } from './database'

/** Puts solves with another kind. Nothing else about them changes. The open pages hear of it also when it stops halfway. */
export async function moveSolves(ids: string[], to: SolveKind) {
  let last
  try {
    for (const id of ids) last = await updateSolve(id, (solve) => ({ ...solve, sessionId: to })) ?? last
  } finally {
    if (last) announceSolveUpdated(last)
  }
}
