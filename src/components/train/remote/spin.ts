/** Four equal quarter turns leave everything as it was, so they are free to mean something. */
export const SPIN = 4
const SPIN_PAUSE_MS = 2000

/** One side turned all the way round, forwards for the next, back for again. */
export class Spin {
  private turns: string[] = []

  reset() { this.turns = [] }

  /** `still` is how long the cube stood before this turn. */
  add(move: string, still: number) { this.turns = still > SPIN_PAUSE_MS ? [move] : [...this.turns, move].slice(-SPIN) }

  /** How many of the turns made were only this. */
  get count() { return this.turns.length === SPIN && this.turns.every((move) => move === this.turns[0]) ? SPIN : 0 }

  get asks(): 'next' | 'again' | undefined { return this.count ? this.turns[0].endsWith("'") ? 'again' : 'next' : undefined }
}
