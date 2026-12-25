export type EdgeSpot = {
  spot: string
  /** Whether the white sticker faces up or down, or in the middle layer the front or back. */
  flat: boolean
  turns: string[]
}

export type EdgeGroup = { id: string; title: string; spots: EdgeSpot[] }

const at = (spot: string, flat: boolean, ...turns: string[]): EdgeSpot => ({ spot, flat, turns })

/** Every way the front cross edge can sit, and the shortest turns home that keep the other cross edges. */
export const CROSS_GROUPS: EdgeGroup[] = [
  { id: 'top-up', title: 'Top layer, cross colour facing up', spots: [at('UF', true, 'F2'), at('UR', true, 'U F2'), at('UB', true, 'U2 F2'), at('UL', true, "U' F2")] },
  { id: 'top-out', title: 'Top layer, cross colour facing out', spots: [at('UF', false, "U' R' F R", "U L F' L'"), at('UR', false, "R' F R"), at('UB', false, "U R' F R", "U' L F' L'"), at('UL', false, "L F' L'")] },
  { id: 'middle-front', title: 'Middle layer, cross colour on the front or back', spots: [at('FR', true, "D R' D'"), at('FL', true, "D' L D"), at('BR', true, "D R D'"), at('BL', true, "D' L' D")] },
  { id: 'middle-side', title: 'Middle layer, cross colour on the left or right', spots: [at('FR', false, 'F'), at('FL', false, "F'"), at('BR', false, 'R2 F R2'), at('BL', false, "L2 F' L2")] },
  { id: 'bottom-down', title: 'Bottom layer, cross colour facing down', spots: [at('DR', true, 'R2 U F2'), at('DB', true, 'B2 U2 F2'), at('DL', true, "L2 U' F2")] },
  { id: 'bottom-out', title: 'Bottom layer, cross colour facing out', spots: [at('DF', false, "F' D R' D'", "F D' L D"), at('DR', false, 'R F'), at('DB', false, "D' R D F", "D L' D' F'"), at('DL', false, "L' F'")] }
]

/** Facelets of each edge spot in Kociemba order, the up, down, front or back sticker first. */
export const EDGE_FACELETS: Record<string, [number, number]> = {
  UF: [7, 19], UR: [5, 10], UB: [1, 46], UL: [3, 37], DF: [28, 25], DR: [32, 16], DB: [34, 52], DL: [30, 43],
  FR: [23, 12], FL: [21, 41], BR: [48, 14], BL: [50, 39]
}

/** The two coloured stickers of the front cross edge on a spot. */
export function edgeStickers({ spot, flat }: Pick<EdgeSpot, 'spot' | 'flat'>): Record<number, 'D' | 'F'> {
  const [first, second] = EDGE_FACELETS[spot]
  return flat ? { [first]: 'D', [second]: 'F' } : { [first]: 'F', [second]: 'D' }
}
