import { slotView, type ArtStyle, type Slot } from '../../domain/caseArt'
import { DIM, defaultScheme, useStickers, type ColorScheme } from './LastLayerDiagram'

const ACROSS = Math.sqrt(3) / 2
/** Where a loose sticker of a far side starts and ends, measured out from the top edge. */
const LOOSE = [3.16, 3.56]

type Point = [number, number]

/** A pair case as the cube looks from above the slot being solved. */
export function SlotDiagram({ setup, style, slot, size = 96, scheme = defaultScheme, label = 'Case' }: {
  setup: string
  style: ArtStyle
  slot: Slot
  size?: number
  scheme?: ColorScheme
  label?: string
}) {
  const colourOf = useStickers(setup, style, scheme)
  return <CubePicture colourOf={colourOf} slot={slot} size={size} label={label} far={style !== 'full'} />
}

/**
 * The cube from above one slot. `colourOf` gives the paint of a facelet in Kociemba order. A sticker
 * on a far side lies loose beside the top edge, and only when it says something about the case. A
 * whole cube in all its colours goes without them (`far`).
 */
export function CubePicture({ colourOf, slot = 'FR', size = 96, label = 'Cube', far = true }: { colourOf: (facelet: number) => string; slot?: Slot; size?: number; label?: string; far?: boolean }) {
  const view = slotView(slot)
  const unit = size / 6.8
  const centre: Point = [size / 2, size / 2 + unit * 0.14]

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
    if (!far) continue
    const [from, to] = LOOSE
    const back = view.back(2 - a)
    const left = view.left(2 - a)
    if (colourOf(back) !== DIM) tiles.push(tile(`b${a}`, back, [at(a, from, 0), at(a + 1, from, 0), at(a + 1, to, 0), at(a, to, 0)]))
    if (colourOf(left) !== DIM) tiles.push(tile(`l${a}`, left, [at(from, a, 0), at(from, a + 1, 0), at(to, a + 1, 0), at(to, a, 0)]))
  }

  return <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} style={{ display: 'block' }}>{tiles}</svg>
}
