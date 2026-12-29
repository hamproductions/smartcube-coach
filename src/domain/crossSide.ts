import type { KPattern } from 'cubing/kpuzzle'
import type { StageRecord } from './models'
import { recoveredNotation } from './sliceRecovery'
import { colourOf } from './slotColours'

type Side = 'U' | 'D' | 'F' | 'B' | 'R' | 'L'

const EDGES = ['UF', 'UR', 'UB', 'UL', 'DF', 'DR', 'DB', 'DL', 'FR', 'FL', 'BR', 'BL']
const CORNERS = ['URF', 'UBR', 'ULB', 'UFL', 'DFR', 'DLF', 'DBL', 'DRB']
const OPPOSITE: Record<Side, Side> = { U: 'D', D: 'U', F: 'B', B: 'F', R: 'L', L: 'R' }
/** The bottom and the top come first, so a tie at the end of a solve without a cross is theirs. */
const SIDES: Side[] = ['D', 'U', 'F', 'B', 'R', 'L']

/** How the sides are called once the cube is turned so that this one is the bottom. */
const TO_BOTTOM: Partial<Record<Side, Record<string, Side>>> = {
  F: { F: 'D', D: 'B', B: 'U', U: 'F', R: 'R', L: 'L' },
  B: { B: 'D', D: 'F', F: 'U', U: 'B', R: 'R', L: 'L' },
  R: { R: 'D', D: 'L', L: 'U', U: 'R', F: 'F', B: 'B' },
  L: { L: 'D', D: 'R', R: 'U', U: 'L', F: 'F', B: 'B' }
}

const home = (pattern: KPattern, orbit: 'EDGES' | 'CORNERS', names: string[], top: Side) => {
  const { pieces, orientation } = pattern.patternData[orbit]
  return names.every((name, index) => name.includes(top) || (pieces[index] === index && orientation[index] === 0))
}

/** The side whose first two layers were done first. A cube reports turns of its sides, so nothing else says which way up it was held. */
export function crossSide(start: KPattern, moves: string[]): Side | undefined {
  let pattern = start
  for (const move of moves) {
    pattern = pattern.applyAlg(move)
    const side = SIDES.find((entry) => home(pattern, 'EDGES', EDGES, OPPOSITE[entry]) && home(pattern, 'CORNERS', CORNERS, OPPOSITE[entry]))
    if (side) return side
  }
  return undefined
}

/** The names of the sides for a cross that lies neither at the bottom nor on top. */
export const namesFor = (side: Side | undefined) => side && TO_BOTTOM[side]

const renamedMove = (move: string, names: Record<string, Side>) => (names[move[0]] ?? move[0]) + move.slice(1)
export const renamed = (alg: string, names: Record<string, Side>) => alg.split(/\s+/).filter(Boolean).map((move) => renamedMove(move, names)).join(' ')

/** What was read with other names, told in the names and colours of the real cube. The slots stay as seen with the cross at the bottom. */
export function namedBack(stage: StageRecord, moves: string[], names: Record<string, Side>): StageRecord {
  const back = Object.fromEntries(Object.entries(names).map(([real, name]) => [name, real as Side]))
  const colours = (list: StageRecord['slotColours']) => list?.map(({ name }) => colourOf(back[SIDES.find((side) => colourOf(side).name === name)!]))
  const move = (name: string | undefined) => name && renamedMove(name, back)
  return {
    ...stage,
    frame: undefined,
    notation: stage.moveCount ? recoveredNotation(moves.slice(stage.startEvent, stage.endEvent + 1)) : stage.notation,
    setupAlg: stage.setupAlg && renamed(stage.setupAlg, back),
    longestPauseAfter: move(stage.longestPauseAfter),
    longestPauseBefore: move(stage.longestPauseBefore),
    slotColours: colours(stage.slotColours),
    betterSlotColours: colours(stage.betterSlotColours),
    passedEasyColours: colours(stage.passedEasyColours)
  }
}
