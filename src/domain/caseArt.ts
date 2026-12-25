/** Which stickers a case picture shows, so that the picture alone tells one case from another. */
export type ArtStyle = 'orientation' | 'corners' | 'full' | 'pair' | 'pair-edges' | 'pair-corners' | 'last-six' | 'last-six-flips'

/** Facelets in Kociemba order (U R F D L B, nine each), grouped by the piece they sit on. */
const CORNERS = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]]
const EDGES = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]]

const STYLES: Record<string, ArtStyle> = {
  OLL: 'orientation', OCLL: 'orientation', '2-Look OLL': 'orientation',
  PLL: 'full', '2-Look PLL': 'full', ZBLL: 'full',
  COLL: 'corners', CMLL: 'corners', OLLCP: 'corners',
  F2L: 'pair', VHLS: 'pair-edges', ZBLS: 'pair-edges', WVLS: 'pair-corners',
  'L6E-EO': 'last-six-flips', 'L6E-EOLR': 'last-six'
}

export const artStyleFor = (set: string): ArtStyle | undefined => STYLES[set]

export const isSlotStyle = (style: ArtStyle) => style.startsWith('pair')

export const isLastSixStyle = (style: ArtStyle) => style.startsWith('last-six')

/** The facelets a last-six picture draws: the top, one sticker on each side, the bottom from front to back. */
export const LAST_SIX = {
  top: [0, 1, 2, 3, 4, 5, 6, 7, 8],
  sides: { front: 19, right: 10, back: 46, left: 37 },
  bottom: [25, 28, 31, 34, 52]
}

/** The facelets with every sticker that says nothing about the case blanked to a dot. */
export function shownStickers(facelets: string, style: ArtStyle): string[] {
  const shown = [...facelets]
  if (style === 'full') return shown
  const topOnly = (piece: number[]) => { for (const index of piece) if (facelets[index] !== 'U') shown[index] = '.' }
  const blank = (piece: number[]) => { for (const index of piece) shown[index] = '.' }
  const lastLayer = (piece: number[]) => piece.some((index) => facelets[index] === 'U')
  if (style === 'orientation') return shown.map((letter) => (letter === 'U' ? letter : '.'))
  if (style === 'corners') {
    EDGES.slice(0, 4).forEach(topOnly)
    return shown
  }
  CORNERS.filter(lastLayer).forEach(style === 'pair-corners' ? topOnly : blank)
  EDGES.filter(lastLayer).forEach(style === 'pair' ? blank : topOnly)
  return shown
}

export type Slot = 'FR' | 'FL' | 'BL' | 'BR'

/** Quarter turns of the whole cube, clockwise from above, that bring a slot to the front right. */
const TURNS_TO_FRONT: Record<Slot, number> = { FR: 0, BR: 1, BL: 2, FL: 3 }

const FACE = { U: 0, R: 9, F: 18, L: 36, B: 45 } as const
const SIDES = ['F', 'R', 'B', 'L'] as const

const spun = (row: number, column: number, turns: number): [number, number] => {
  let cell: [number, number] = [row, column]
  for (let turn = 0; turn < turns; turn += 1) cell = [2 - cell[1], cell[0]]
  return cell
}

/** Facelet indices of the five faces a picture draws, seen with `slot` at the front right. */
export function slotView(slot: Slot) {
  const turns = TURNS_TO_FRONT[slot]
  const side = (position: number) => FACE[SIDES[(position + turns) % 4]]
  return {
    top: (row: number, column: number) => { const [r, c] = spun(row, column, turns); return FACE.U + r * 3 + c },
    front: (row: number, column: number) => side(0) + row * 3 + column,
    right: (row: number, column: number) => side(1) + row * 3 + column,
    back: (position: number) => side(2) + 2 - position,
    left: (position: number) => side(3) + position
  }
}

export const slotFrom = (value: string | undefined): Slot => {
  const slot = value?.toUpperCase()
  return slot && slot in TURNS_TO_FRONT ? slot as Slot : 'FR'
}
