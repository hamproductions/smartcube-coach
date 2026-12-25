export type Trigger = {
  id: string
  /** Only when cubers have a word for it. */
  name?: string
  moves: string
}

/** Short runs a hand does in one motion. */
export const TRIGGERS: Trigger[] = [
  { id: 'sexy', name: 'Sexy move', moves: "R U R' U'" },
  { id: 'sexy-back', name: 'Reverse sexy', moves: "U R U' R'" },
  { id: 'sledge', name: 'Sledgehammer', moves: "R' F R F'" },
  { id: 'hedge', name: 'Hedgeslammer', moves: "F R' F' R" },
  { id: 'insert', moves: "R U R'" },
  { id: 'insert-back', moves: "R U' R'" },
  { id: 'insert-two', moves: "R U2 R'" },
  { id: 'left-sexy', moves: "L' U' L U" },
  { id: 'left-sexy-back', moves: "U' L' U L" },
  { id: 'left-sledge', moves: "L F' L' F" },
  { id: 'left-hedge', moves: "F' L F L'" },
  { id: 'left-insert', moves: "L' U' L" },
  { id: 'left-insert-back', moves: "L' U L" },
  { id: 'left-insert-two', moves: "L' U2 L" }
]

export type Chunk = { moves: string[]; trigger?: Trigger }

const split = (alg: string) => alg.replace(/[()]/g, ' ').split(/\s+/).filter(Boolean)
const flip = (move: string) => (move.endsWith('2') ? move : move.endsWith("'") ? move.slice(0, -1) : `${move}'`)
const SWAPPED: Record<'left-right' | 'front-back', Record<string, string>> = { 'left-right': { R: 'L', L: 'R' }, 'front-back': { F: 'B', B: 'F' } }

/** The same turns done from the last to the first, so they undo the run. */
export const backwards = (alg: string) => split(alg).reverse().map(flip).join(' ')

/** The same run of face turns as seen in a mirror. */
export const mirrored = (alg: string, across: 'left-right' | 'front-back' = 'left-right') =>
  split(alg).map((move) => flip(`${SWAPPED[across][move[0]] ?? move[0]}${move.slice(1)}`)).join(' ')

const ORDER = TRIGGERS.map((trigger) => ({ trigger, moves: split(trigger.moves) })).sort((left, right) => right.moves.length - left.moves.length)

/** An algorithm cut into the runs a hand does in one motion. The turns and their order never change. */
export function chunks(alg: string): Chunk[] {
  const moves = split(alg)
  const out: Chunk[] = []
  let loose: string[] = []
  const flush = () => { if (loose.length) out.push({ moves: loose }); loose = [] }
  for (let index = 0; index < moves.length;) {
    const found = ORDER.find((entry) => entry.moves.every((move, offset) => moves[index + offset] === move))
    if (!found) { loose.push(moves[index]); index += 1; continue }
    flush()
    out.push({ moves: found.moves, trigger: found.trigger })
    index += found.moves.length
  }
  flush()
  return out
}
