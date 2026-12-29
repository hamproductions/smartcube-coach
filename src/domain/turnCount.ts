import { recoveredNotation } from './sliceRecovery'

/** Turns as a solver counts them: two quarters of one face in a row are one half turn. */
export function countTurns(moves: string[]) {
  let count = 0
  let open = ''
  for (const move of moves) {
    if (move === open) { open = ''; continue }
    count += 1
    open = move.endsWith('2') ? '' : move
  }
  return count
}

/** Turns as an algorithm is written: a cube reports a slice as its two sides, and a half slice as four quarters. */
export function countWritten(moves: string[]) {
  const joined: string[] = []
  for (const move of moves) {
    if (joined.at(-1) === move && !move.includes('2')) joined[joined.length - 1] = move.endsWith("'") ? `${move[0]}2'` : `${move}2`
    else joined.push(move)
  }
  return countTurns(recoveredNotation(joined).split(' ').filter(Boolean))
}
