/** What a solver's hands do, written down by people who watched or turned it. */
export type WrittenTricks = {
  algorithm: string
  /** Where the right thumb is at the start: -1 underneath, 0 on the front, 1 on top. */
  thumb: -1 | 0 | 1
  /**
   * One word for each turn: `w` the right wrist (`w+` and `w-` say which way a half turn goes), otherwise the hand (`r`, `l`) and the
   * finger (`i` index, `m` middle, `r` ring, `p` little, `t` thumb). `&` turns together with the one before. `|-1` takes a new grip first.
   */
  hands: string
  by: string
  source: { name: string; url: string }
}

const MATS = { by: 'Mats Valk', source: { name: 'his G perms, written down on speedsolving.com', url: 'https://www.speedsolving.com/threads/matsvalks-g-perms-fingertricks.48205/' } }

/**
 * The notation of the first source names hand, finger and the corner it works on: `U'(i1)` is the left index at the back left.
 * https://www.speedsolving.com/threads/finger-trick-notation.44582/
 */
export const WRITTEN: WrittenTricks[] = [
  { algorithm: "R2 U R' U R' U' R U' R2 D U' R' U R D'", thumb: -1, hands: 'w+ li w ri w li w li ri lr li w ri w lr', ...MATS },
  { algorithm: "R' U' R U D' R2 U R' U R U' R U' R2 D", thumb: 0, hands: 'w li w ri lr |-1w+ li w ri w li rm li w- lr', ...MATS },
  { algorithm: "R U R' U' D R2 U' R U' R' U R' U R2 D'", thumb: -1, hands: 'w ri w li lr w+ li ri li w ri w rp w+ rr', ...MATS },
  {
    algorithm: "R U R' U' R' F R2 U' R' U' R U R' F'", thumb: 0, hands: 'w ri w li w ri w+ li w li w li w rt', by: 'cubealgs.com',
    source: { name: 'its T perm', url: 'https://cubealgs.com/pll/t-perm/' }
  },
  {
    algorithm: "R2 U' R U' R U R' U R2 U D' R U' R' D", thumb: 0, hands: 'w- rr w li w ri w li w+ ri lr& w li w lr', by: 'J Perm',
    source: { name: 'the way without a new grip, written down on speedsolving.com', url: 'https://www.speedsolving.com/threads/hd-truong-giangs-progression-thread.85286/' }
  }
]

const A_PERM = { name: 'CubingAuthority and CubeHead', url: 'https://cubingauthority.com/pll/' }

/** Single turns that are written down where the whole algorithm is not. A question mark leaves open which finger comes first. */
export const WRITTEN_TURNS: Array<{ algorithms: string[]; turn: string; hands: string; source: { name: string; url: string } }> = [
  { algorithms: ["l' U R' D2 R U' R' D2 R2", "x R' U R' D2 R U' R' D2 R2 x'", "x' R U' R D2 R' U R D2 R2 x", "x R2 D2 R U R' D2 R U' R x'"], turn: 'D2', hands: 'lrp?', source: A_PERM },
  { algorithms: ["R U' R' U' R U R D R' U' R D' R' U2 R'"], turn: "D'", hands: 'lr', source: { name: 'CubeHead', url: 'https://www.cube.academy/pll-algs' } }
]

/** A double slice is ring, then middle, on the left hand, which is what several solvers there write. */
export const DOUBLE_SLICE = { hands: 'lrm', source: { name: 'solvers on speedsolving.com', url: 'https://www.speedsolving.com/threads/how-i-perform-m-moves.40427/' } }
