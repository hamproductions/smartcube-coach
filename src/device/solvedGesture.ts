const TURNS = 4
const LONGEST_GAP_MS = 1500

/**
 * Four quarter turns of the bottom bring a cube back to where it was, so they are free to mean "my cube is solved".
 * Once a scramble is under way it takes eight, because four could be a slip of the hand. A solve is never touched.
 */
export class SolvedGesture {
  private turns: string[] = []
  private last = 0
  private needed = TURNS

  /** `state` is what was going on before this turn. Answers with the side when the gesture is complete. */
  feel(move: string, state: 'free' | 'scrambling' | 'solving', now: number): string | undefined {
    if (move !== this.turns[0] || now - this.last > LONGEST_GAP_MS) {
      this.turns = []
      this.needed = state === 'free' ? TURNS : state === 'scrambling' ? 2 * TURNS : Infinity
    }
    this.last = now
    this.turns.push(move)
    if (this.turns.length < this.needed) return undefined
    this.turns = []
    return move[0]
  }
}
