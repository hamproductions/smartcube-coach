import { useEffect, useState } from 'react'
import { shownStickers, type ArtStyle } from '../../domain/caseArt'
import type { Arrow } from '../../sheets/algorithmArrows'

// Why this exists rather than another twisty-player.
//
// cubing.js hard-codes its colour scheme (U is white) in the 3D chunk, and its only colour
// hook — `experimental-sprite` — is the picture-cube feature: the texture is applied solely
// when the stickering mask's specialBehaviour is "picture" (see the sprite/UV block in
// cubing's twisty-dynamic-3d chunk). There is no supported way to ask it for a yellow top.
// Rotating the puzzle does not help either: `experimental-2D-LL` draws whatever is on U, so
// rotating yellow onto U moves the last layer off U and the diagram stops being the case.
//
// So the last-layer diagram is drawn here, the way every speedcubing trainer draws it: the
// U face as a 3x3 grid with a tab per side facelet, coloured from a scheme we own. That
// also drops 20 WebGL players from the case grid.

export type StickerColor = 'white' | 'yellow' | 'red' | 'orange' | 'green' | 'blue'

/** Which real colour each cube face carries. Default is the usual yellow-top hold. */
export type ColorScheme = Record<'U' | 'R' | 'F' | 'D' | 'L' | 'B', StickerColor>

export const defaultScheme: ColorScheme = {
  U: 'yellow', R: 'orange', F: 'green', D: 'white', L: 'red', B: 'blue'
}

// A cube's colours are fixed relative to each other; only which one you hold on top varies.
// Placing each colour on an axis of the standard scheme (white up, green front, red right)
// lets the rest be derived: R is U x F. Guessing a lookup table would put orange and red on
// the wrong sides for half the holds, which is worse than offering no choice at all.
const AXIS: Record<StickerColor, [number, number, number]> = {
  white: [0, 1, 0], yellow: [0, -1, 0],
  green: [0, 0, 1], blue: [0, 0, -1],
  red: [1, 0, 0], orange: [-1, 0, 0]
}

const colourAt = (vector: [number, number, number]) =>
  (Object.keys(AXIS) as StickerColor[]).find((colour) =>
    AXIS[colour].every((component, index) => component === vector[index]))

const negate = ([x, y, z]: [number, number, number]): [number, number, number] => [-x, -y, -z]

const cross = (a: [number, number, number], b: [number, number, number]): [number, number, number] =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/** The scheme for holding `top` up with `front` toward you, or null if that is not a hold. */
export function schemeFor(top: StickerColor, front: StickerColor): ColorScheme | null {
  const up = AXIS[top]
  const toward = AXIS[front]
  // Same colour, or opposite colours, is not a hold a cube can take.
  if (up.every((component, index) => component === toward[index])) return null
  if (up.every((component, index) => component === -toward[index])) return null
  const right = colourAt(cross(up, toward))
  const down = colourAt(negate(up))
  const back = colourAt(negate(toward))
  const left = right && colourAt(negate(AXIS[right]))
  if (!right || !down || !back || !left) return null
  return { U: top, F: front, R: right, D: down, B: back, L: left }
}

export const HEX: Record<StickerColor, string> = {
  white: '#ffffff', yellow: '#ffd500', red: '#d1202a',
  orange: '#ff7a1f', green: '#12b65a', blue: '#0b5bd3'
}

export const DIM = '#40444d'

/** Facelet string order is Kociemba's: U R F D L B, nine per face, row major. */
const FACE_OFFSET = { U: 0, R: 9, F: 18, D: 27, L: 36, B: 45 } as const

/** The facelet index each drawn cell reads, for the diagram's own geometry test. */
export const diagramFaceletIndex = {
  top: (row: number, column: number) => FACE_OFFSET.U + row * 3 + column,
  back: (position: number) => FACE_OFFSET.B + (2 - position),
  front: (position: number) => FACE_OFFSET.F + position,
  left: (position: number) => FACE_OFFSET.L + position,
  right: (position: number) => FACE_OFFSET.R + (2 - position)
}

export async function faceletsAfter(setup: string) {
  const [{ Alg }, { patternToFacelets, solvedPattern }, { heldSetup }] = await Promise.all([
    import('cubing/alg'),
    import('../../domain/cubedex/cubeUtils'),
    import('../../domain/heldSetup')
  ])
  const solved = await solvedPattern()
  return patternToFacelets(setup.trim() ? solved.applyAlg(Alg.fromString(heldSetup(setup))) : solved)
}

/** The colours a case picture paints, with the stickers that say nothing dimmed. */
export function useStickers(setup: string, style: ArtStyle, scheme: ColorScheme) {
  const [stickers, setStickers] = useState<string[]>()

  useEffect(() => {
    let cancelled = false
    void faceletsAfter(setup).then((facelets) => { if (!cancelled) setStickers(shownStickers(facelets, style)) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [setup, style])

  return (faceletIndex: number) => {
    const letter = stickers?.[faceletIndex] as keyof ColorScheme | undefined
    return letter && letter in scheme ? HEX[scheme[letter]] : DIM
  }
}

const DARK_TOPS: StickerColor[] = ['blue', 'red']

function ArrowMark({ arrow, unit, centreOf, fill }: { arrow: Arrow; unit: number; centreOf: (index: number) => number; fill: string }) {
  const [x1, y1, x2, y2] = [arrow.from % 3, Math.floor(arrow.from / 3), arrow.to % 3, Math.floor(arrow.to / 3)].map(centreOf)
  const length = Math.hypot(x2 - x1, y2 - y1)
  const [ax, ay] = [(x2 - x1) / length, (y2 - y1) / length]
  const at = (along: number, aside: number) => `${x1 + ax * along - ay * aside},${y1 + ay * along + ax * aside}`
  const head = unit * 0.4
  const wide = unit * 0.23
  const thin = unit * 0.075
  const tip = length + unit * 0.12
  const tail = arrow.both
    ? [at(head - unit * 0.12, thin), at(head - unit * 0.12, wide), at(-unit * 0.12, 0), at(head - unit * 0.12, -wide), at(head - unit * 0.12, -thin)]
    : [at(0, thin), at(0, -thin)]
  return <polygon points={[...tail, at(tip - head, -thin), at(tip - head, -wide), at(tip, 0), at(tip - head, wide), at(tip - head, thin)].join(' ')} fill={fill} />
}

export function LastLayerDiagram({ setup, style, size = 96, scheme = defaultScheme, label = 'Case', arrows = [] }: {
  setup: string
  style: ArtStyle
  size?: number
  scheme?: ColorScheme
  label?: string
  /** What moves, drawn over the top face. */
  arrows?: Arrow[]
}) {
  const colourOf = useStickers(setup, style, scheme)

  // Geometry: a 3x3 U face with a row of tabs on each side, as on every OLL/PLL sheet.
  const unit = size / 4.32
  const gap = unit * 0.08
  const tab = unit * 0.42
  const origin = tab + gap * 2

  const cell = (x: number, y: number, w: number, h: number, fill: string, key: string) => (
    <rect key={key} x={x} y={y} width={w} height={h} rx={unit * 0.12} fill={fill} stroke="#101114" strokeWidth={gap} />
  )

  const squares = []
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      squares.push(cell(
        origin + column * (unit + gap),
        origin + row * (unit + gap),
        unit, unit,
        colourOf(FACE_OFFSET.U + row * 3 + column),
        `u-${row}-${column}`
      ))
    }
  }

  // Tab order, established by turning single faces on a solved cube and reading which
  // facelet index moved (see lastLayerDiagram.test.ts, which pins each of these):
  //   F and L run with the diagram; B and R run against it, because their top rows are
  //   indexed from the far side when you face them.
  for (let index = 0; index < 3; index += 1) {
    squares.push(cell(origin + index * (unit + gap), origin - tab - gap, unit, tab, colourOf(FACE_OFFSET.B + (2 - index)), `b-${index}`))
    squares.push(cell(origin + index * (unit + gap), origin + 3 * (unit + gap), unit, tab, colourOf(FACE_OFFSET.F + index), `f-${index}`))
    squares.push(cell(origin - tab - gap, origin + index * (unit + gap), tab, unit, colourOf(FACE_OFFSET.L + index), `l-${index}`))
    squares.push(cell(origin + 3 * (unit + gap), origin + index * (unit + gap), tab, unit, colourOf(FACE_OFFSET.R + (2 - index)), `r-${index}`))
  }

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} style={{ display: 'block' }}>
      {squares}
      {arrows.map((arrow) => <ArrowMark key={`${arrow.from}-${arrow.to}`} arrow={arrow} unit={unit} centreOf={(index) => origin + index * (unit + gap) + unit / 2} fill={DARK_TOPS.includes(scheme.U) ? '#ffffff' : '#101114'} />)}
    </svg>
  )
}
