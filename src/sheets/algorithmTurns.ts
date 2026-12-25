import { faceTurnsOnly } from '../domain/faceTurnsOnly'

const AXIS: Record<string, string> = { U: 'y', D: 'y', R: 'x', L: 'x', F: 'z', B: 'z' }
const clean = (alg: string) => alg.replace(/[()]/g, ' ').replace(/2'/g, '2').trim()
const quarters = (move: string) => (move.endsWith("'") ? 3 : move.endsWith('2') ? 2 : 1)

/** The turns the cube itself makes, without the top turns before and after them. */
function core(alg: string, hold: string) {
  const runs: Array<{ axis: string; turned: Map<string, number> }> = []
  for (const move of faceTurnsOnly(clean(alg), hold).moves) {
    const axis = AXIS[move[0]]
    if (runs.at(-1)?.axis !== axis) runs.push({ axis, turned: new Map() })
    const { turned } = runs.at(-1)!
    turned.set(move[0], ((turned.get(move[0]) ?? 0) + quarters(move)) % 4)
  }
  const moves = runs.flatMap(({ turned }) => [...turned].filter(([, count]) => count).sort(([left], [right]) => left.localeCompare(right)).map(([face, count]) => `${face}${count}`))
  while (moves[0]?.startsWith('U')) moves.shift()
  while (moves.at(-1)?.startsWith('U')) moves.pop()
  return moves.join(' ')
}

/** Whether two algorithms are the same turns, whatever the wide or slice names, the hold or the first top turn. */
export function sameTurns(left: string, right: string) {
  const wanted = core(left, '')
  return ['', 'y', 'y2', "y'"].some((hold) => core(right, hold) === wanted)
}

/** Turning the solved cube in the hand is not part of the solution. */
export const withoutLastHold = (alg: string) => alg.replace(/(\s+y[2']*)+\s*$/, '')
