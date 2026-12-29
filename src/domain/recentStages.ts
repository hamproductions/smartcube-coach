import type { SolveRecord, StageRecord } from './models'

const RECENT = 100

/** The stages of the last solves that have any, oldest first. The database hands stages out in the order of random ids. */
export function recentStages(solves: SolveRecord[], stages: StageRecord[], until = Infinity, count = RECENT): StageRecord[] {
  const bySolve = new Map<string, StageRecord[]>()
  for (const stage of stages) {
    const list = bySolve.get(stage.solveId)
    if (list) list.push(stage)
    else bySolve.set(stage.solveId, [stage])
  }
  return solves
    .filter((solve) => solve.penalty !== 'dnf' && solve.endedAt <= until && bySolve.has(solve.id))
    .sort((left, right) => right.endedAt - left.endedAt)
    .slice(0, count)
    .reverse()
    .flatMap((solve) => bySolve.get(solve.id)!)
}
