import { Alg } from 'cubing/alg'
import { cube3x3x3 } from 'cubing/puzzles'
import { faceTurnsOnly } from '../../../domain/faceTurnsOnly'

export function faceMoves(alg: string): string[] {
  const folded = faceTurnsOnly(alg.replace(/[()]/g, ' ')).moves.join(' ')
  if (!folded) return []
  return new Alg(folded).experimentalSimplify({ cancel: true, puzzleLoader: cube3x3x3 }).toString().replace(/2'/g, '2').split(/\s+/).filter(Boolean)
}
