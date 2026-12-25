import { Alg } from 'cubing/alg'
import { faceTurnsOnly } from './faceTurnsOnly'

const known = new Map<string, string>()

/**
 * The setup for a case, started from a solved cube held so that the case ends up in the hold its
 * algorithm begins in. Some algorithms finish with the cube turned in the hand. Undoing that turn
 * after the setup instead shows the case from another side than the first move expects.
 */
export function heldSetup(setup: string): string {
  const found = known.get(setup)
  if (found !== undefined) return found
  const plain = setup.replace(/[()]/g, ' ')
  const { rotation } = faceTurnsOnly(plain.replace(/2'/g, '2'))
  const held = rotation ? `${new Alg(rotation).invert().toString()} ${plain}`.trim() : plain
  known.set(setup, held)
  return held
}
