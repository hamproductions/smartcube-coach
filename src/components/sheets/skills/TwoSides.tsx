import type { Cue, Relation } from '../../../sheets/skillPll'
import { DIM } from '../../ui/LastLayerDiagram'
import { GROUND, LIT } from './parts'

type Point = [number, number]

const NEAR: Point = [60, 28]
const ACROSS = 19
const RISE = 4.4
const TALL = 27

const at = (left: number, right: number, down: number): Point => [NEAR[0] + (right - left) * ACROSS, NEAR[1] - (left + right) * RISE + down * TALL]
const points = (corners: Point[]) => corners.map((corner) => corner.join(',')).join(' ')
const middle = (sticker: number): Point => (sticker < 3 ? at(2.5 - sticker, 0, 0.5) : at(0, sticker - 2.5, 0.5))

/** Dot: these match. Ring: these are opposite. Cross: neither. */
export function CueMark({ relation, at: [x, y] }: { relation: Relation; at: Point }) {
  if (relation === 'match') return <circle cx={x} cy={y} r="4.2" fill={GROUND} stroke={LIT} strokeWidth="1.8" />
  if (relation === 'opposite') return <g fill="none"><circle cx={x} cy={y} r="7" stroke={GROUND} strokeWidth="5.4" /><circle cx={x} cy={y} r="7" stroke={LIT} strokeWidth="2.4" /></g>
  const cross = `M${x - 4.6} ${y - 4.6}l9.2 9.2m0 -9.2l-9.2 9.2`
  return <g fill="none" strokeLinecap="round"><path d={cross} stroke={GROUND} strokeWidth="6" /><path d={cross} stroke={LIT} strokeWidth="2.6" /></g>
}

/** The top layer seen from the front right corner: six side stickers, left to right. */
export function TwoSides({ fills, top, cues = [], label }: { fills: Array<string | undefined>; top: string; cues?: Cue[]; label?: string }) {
  const tiles = []
  for (let left = 0; left < 3; left += 1) for (let right = 0; right < 3; right += 1) tiles.push({ key: `u${left}${right}`, fill: top, corners: [at(left, right, 0), at(left + 1, right, 0), at(left + 1, right + 1, 0), at(left, right + 1, 0)] })
  for (let index = 0; index < 3; index += 1) {
    const from = 2 - index
    tiles.push({ key: `f${index}`, fill: fills[index] ?? DIM, corners: [at(from + 1, 0, 0), at(from, 0, 0), at(from, 0, 1), at(from + 1, 0, 1)] })
    tiles.push({ key: `r${index}`, fill: fills[index + 3] ?? DIM, corners: [at(0, index, 0), at(0, index + 1, 0), at(0, index + 1, 1), at(0, index, 1)] })
  }
  const marks = cues.flatMap((cue) => cue.between.map((sticker) => ({ sticker, relation: cue.relation }))).sort((left, right) => Number(left.relation === 'match') - Number(right.relation === 'match'))
  return (
    <svg viewBox="0 0 120 57" width="100%" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ display: 'block' }}>
      {tiles.map((tile) => <polygon key={tile.key} points={points(tile.corners)} fill={tile.fill} stroke={GROUND} strokeWidth="2.2" strokeLinejoin="round" />)}
      {marks.map(({ sticker, relation }) => <CueMark key={`${relation}${sticker}`} relation={relation} at={middle(sticker)} />)}
    </svg>
  )
}
