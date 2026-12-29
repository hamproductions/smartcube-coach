import type { TimestampedMove } from './reconstruction'

const LOOK_MS = 500
/** Fewer turns of a side than this are no algorithm. */
const AN_ALGORITHM = 3

/**
 * Whether a step of the last layer was done with two algorithms and a look between them, as solvers do who do not know the one for the case yet.
 * Inside one algorithm the pairs are open, so a stop there leaves the cube in pieces. Between two everything under them is whole.
 */
export function isTwoSteps(segment: TimestampedMove[], isWhole: (index: number) => boolean, top: 'U' | 'D') {
  const sides = segment.flatMap(({ move }, index) => (move[0] === top || /^[xyz]/.test(move) ? [] : [index]))
  return segment.some(({ timestamp }, index) => {
    const next = sides.find((side) => side > index)
    if (next === undefined || !isWhole(index)) return false
    const before = sides.filter((side) => side <= index).length
    return before >= AN_ALGORITHM && sides.length - before >= AN_ALGORITHM && segment[next].timestamp - timestamp >= LOOK_MS
  })
}
