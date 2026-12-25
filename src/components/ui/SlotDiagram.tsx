import { slotView, type ArtStyle, type Slot } from '../../domain/caseArt'
import { defaultScheme, useStickers, type ColorScheme } from './LastLayerDiagram'

const ACROSS = Math.sqrt(3) / 2
const FLAP = 0.42

type Point = [number, number]

/**
 * A pair case as the cube looks from above the slot being solved, with the two far sides
 * of the top layer folded up so no sticker of the pair is ever out of sight.
 */
export function SlotDiagram({ setup, style, slot, size = 96, scheme = defaultScheme, label = 'Case' }: {
  setup: string
  style: ArtStyle
  slot: Slot
  size?: number
  scheme?: ColorScheme
  label?: string
}) {
  const colourOf = useStickers(setup, style, scheme)
  const view = slotView(slot)
  const unit = size / 7
  const centre: Point = [size / 2, size / 2 + unit * 0.35]

  // `left` and `right` run away from the near top corner along the two top edges, `down` along the slot.
  const at = (left: number, right: number, down: number): Point => [
    centre[0] + (right - left) * ACROSS * unit,
    centre[1] + (down - (left + right) / 2) * unit
  ]
  const tile = (key: string, facelet: number, corners: Point[]) => (
    <polygon key={key} points={corners.map((point) => point.join(',')).join(' ')} fill={colourOf(facelet)} stroke="#101114" strokeWidth={unit * 0.12} strokeLinejoin="round" />
  )

  const tiles = []
  for (let a = 0; a < 3; a += 1) {
    for (let b = 0; b < 3; b += 1) {
      tiles.push(tile(`u${a}${b}`, view.top(2 - b, 2 - a), [at(a, b, 0), at(a + 1, b, 0), at(a + 1, b + 1, 0), at(a, b + 1, 0)]))
      tiles.push(tile(`f${a}${b}`, view.front(b, 2 - a), [at(a, 0, b), at(a + 1, 0, b), at(a + 1, 0, b + 1), at(a, 0, b + 1)]))
      tiles.push(tile(`r${a}${b}`, view.right(b, a), [at(0, a, b), at(0, a + 1, b), at(0, a + 1, b + 1), at(0, a, b + 1)]))
    }
    tiles.push(tile(`b${a}`, view.back(2 - a), [at(a, 3, 0), at(a + 1, 3, 0), at(a + 1, 3, -FLAP), at(a, 3, -FLAP)]))
    tiles.push(tile(`l${a}`, view.left(2 - a), [at(3, a, 0), at(3, a + 1, 0), at(3, a + 1, -FLAP), at(3, a, -FLAP)]))
  }

  return <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} style={{ display: 'block' }}>{tiles}</svg>
}
