import { DIM, HEX, type ColorScheme } from '../../ui/LastLayerDiagram'
import { GROUND, LIT } from './parts'

type Point = [number, number]

const HALF = [25, 39, 53, 67, 76]
const CENTRES = [4, 13, 22, 40, 49]
const DOWN: Record<number, number[]> = { 0: [27, 28, 29], 1: [29, 32, 35], 2: [35, 34, 33], 3: [33, 30, 27] }
const SIDE_START = [18, 9, 45, 36]

const spun = ([x, y]: Point, quarters: number): Point => (quarters ? spun([y, -x], quarters - 1) : [x, y])

/**
 * The cube seen from above with its four sides folded out and the rim of the bottom outside them,
 * so both stickers of an edge can be seen wherever it is. The front is at the bottom.
 */
export function EdgeMap({ stickers, home, scheme, label, size = 200 }: { stickers: Record<number, keyof ColorScheme>; home?: number[]; scheme: ColorScheme; label: string; size?: number }) {
  const shown: Record<number, keyof ColorScheme> = { [CENTRES[0]]: 'U', [CENTRES[1]]: 'R', [CENTRES[2]]: 'F', [CENTRES[3]]: 'L', [CENTRES[4]]: 'B', ...stickers }
  const tile = (facelet: number, corners: Point[], key: string) => {
    const lit = facelet in stickers
    return <polygon key={key} points={corners.map((point) => point.join(',')).join(' ')} fill={shown[facelet] ? HEX[scheme[shown[facelet]]] : DIM} fillOpacity={lit || !CENTRES.includes(facelet) ? 1 : 0.55} stroke={GROUND} strokeWidth="1.8" strokeLinejoin="round" />
  }
  const tiles = []
  for (let row = 0; row < 3; row += 1) for (let column = 0; column < 3; column += 1) {
    const step = (HALF[0] * 2) / 3
    const [x, y] = [-HALF[0] + column * step, -HALF[0] + row * step]
    tiles.push(tile(row * 3 + column, [[x, y], [x + step, y], [x + step, y + step], [x, y + step]], `u${row}${column}`))
  }
  const outline: Point[][] = []
  for (let side = 0; side < 4; side += 1) for (let row = 0; row < 4; row += 1) for (let column = 0; column < 3; column += 1) {
    const [inner, outer] = [HALF[row], HALF[row + 1]]
    const across = (half: number, step: number) => -half + (half * 2 * step) / 3
    const corners = ([[across(inner, column), inner], [across(inner, column + 1), inner], [across(outer, column + 1), outer], [across(outer, column), outer]] as Point[]).map((point) => spun(point, side))
    const facelet = row < 3 ? SIDE_START[side] + row * 3 + column : DOWN[side][column]
    tiles.push(tile(facelet, corners, `${side}${row}${column}`))
    if (home?.includes(facelet)) outline.push(corners)
  }
  return (
    <svg viewBox="-78 -78 156 156" width="100%" role="img" aria-label={label} style={{ display: 'block', maxWidth: size }}>
      <rect x="-78" y="-78" width="156" height="156" rx="10" fill={GROUND} />
      {tiles}
      {outline.map((corners, index) => <polygon key={index} points={corners.map((point) => point.join(',')).join(' ')} fill="none" stroke={LIT} strokeWidth="1.8" strokeDasharray="3 2.4" strokeLinejoin="round" />)}
    </svg>
  )
}
