import { followed } from '../domain/training'
import { repositories } from './database'

/** Every page reads the stored cases, so a replaced algorithm is moved along once when the app starts. */
export async function followCatalogue() {
  const old = (await repositories.algorithms.all()).flatMap((record) => followed(record) ?? [])
  await Promise.all(old.map(repositories.algorithms.put))
  return old.length
}
