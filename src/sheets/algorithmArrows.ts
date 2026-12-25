import type { KPattern } from 'cubing/kpuzzle'

/** `from` and `to` are cells of the top face, row by row from the back left. */
export type Arrow = { from: number; to: number; both?: boolean }

export type SwapKind = 'edges' | 'corners' | 'neighbours' | 'opposite' | 'cycles'

const CORNER_CELLS = [8, 2, 0, 6]
const EDGE_CELLS = [7, 5, 1, 3]

function loops(pieces: number[], turn: number) {
  const seen = new Set<number>()
  const found: number[][] = []
  for (let start = 0; start < 4; start += 1) {
    const loop: number[] = []
    for (let at = start; !seen.has(at); at = (pieces[at] + turn) % 4) { seen.add(at); loop.push(at) }
    if (loop.length > 1) found.push(loop)
  }
  return found
}

const drawn = (loop: number[], cells: number[]): Arrow[] =>
  loop.length === 2
    ? [{ from: cells[loop[0]], to: cells[loop[1]], both: true }]
    : loop.map((at, index) => ({ from: cells[at], to: cells[loop[(index + 1) % loop.length]] }))

/**
 * What has to move in the last layer. The top may end a quarter turn off, so all four ends are
 * read and the one that moves the least, in the shortest loops, is the one a cuber sees.
 */
export function lastLayerSwaps(pattern: KPattern): { kind: SwapKind; arrows: Arrow[] } {
  const corners = pattern.patternData.CORNERS.pieces.slice(0, 4)
  const edges = pattern.patternData.EDGES.pieces.slice(0, 4)
  const size = (list: number[][]) => list.reduce((total, loop) => total + loop.length, 0)
  const longest = (list: number[][]) => Math.max(0, ...list.map((loop) => loop.length))
  const [best] = [0, 1, 2, 3]
    .map((turn) => ({ corners: loops(corners, turn), edges: loops(edges, turn) }))
    .map((ends) => ({ ...ends, rank: [size(ends.corners) + size(ends.edges), longest([...ends.corners, ...ends.edges]), size(ends.corners)] }))
    .sort((left, right) => left.rank[0] - right.rank[0] || left.rank[1] - right.rank[1] || left.rank[2] - right.rank[2])
  const arrows = [...best.corners.flatMap((loop) => drawn(loop, CORNER_CELLS)), ...best.edges.flatMap((loop) => drawn(loop, EDGE_CELLS))]
  if (!best.corners.length) return { kind: 'edges', arrows }
  if (!best.edges.length) return { kind: 'corners', arrows }
  const [first] = best.corners
  if (first.length !== 2) return { kind: 'cycles', arrows }
  return { kind: Math.abs(first[0] - first[1]) === 2 ? 'opposite' : 'neighbours', arrows }
}
