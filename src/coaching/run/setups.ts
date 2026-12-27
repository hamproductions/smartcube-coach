const AXES = [['U', 'D'], ['R', 'L'], ['F', 'B']]
const SUFFIXES = ['', "'", '2']
const MIX_TURNS = 12

export function mixingTurns(random: () => number = Math.random, count = MIX_TURNS) {
  const moves: string[] = []
  let axis = -1
  while (moves.length < count) {
    const next = Math.floor(random() * AXES.length)
    if (next === axis) continue
    axis = next
    moves.push(`${AXES[axis][Math.floor(random() * 2)]}${SUFFIXES[Math.floor(random() * SUFFIXES.length)]}`)
  }
  return moves
}
