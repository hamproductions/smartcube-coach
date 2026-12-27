import { repositories } from './database'

/** Solves the solver wants to keep as normal ones. Solve, Stats and every synced device ask from the same list. */
export const KEPT = 'solve.kind.no'

export async function readKept(): Promise<Set<string>> {
  const stored = (await repositories.settings.get(KEPT))?.value
  return new Set(Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : [])
}

export async function keepAsTheyAre(ids: string[]) {
  const kept = new Set([...await readKept(), ...ids])
  await repositories.settings.put({ key: KEPT, value: [...kept] })
  return kept
}
