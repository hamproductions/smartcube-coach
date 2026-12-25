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
