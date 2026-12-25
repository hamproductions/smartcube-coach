import type { Slot } from '../../../domain/caseArt'
import { INSERT_SLOTS, SPOT_NAMES, TOP_SPOTS, type Fate, type InsertEffect } from '../../../sheets/skillInserts'
import { GROUND, LIT } from './parts'

const CELL = 30
const STEP = 33
const START = 17
const SAFE = '#12b65a'
const LOOSE = '#40444d'
const PICKED = '#ffd500'
const AWAY = '#b4b9c2'

type Point = [number, number]

const corner = (spot: string): Point => { const index = TOP_SPOTS.indexOf(spot); return [START + (index % 3) * STEP, START + Math.floor(index / 3) * STEP] }
const middle = (spot: string): Point => { const [x, y] = corner(spot); return [x + CELL / 2, y + CELL / 2] }
const SLOT_AT: Record<Slot, Point> = { BL: [9, 9], BR: [121, 9], FL: [9, 121], FR: [121, 121] }
const CENTRE = 65

function Arrow({ from, to, colour, dashed }: { from: Point; to: Point; colour: string; dashed?: boolean }) {
  const mid: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
  const out: Point = [mid[0] - CENTRE, mid[1] - CENTRE]
  const away = Math.hypot(...out)
  const along: Point = [to[0] - from[0], to[1] - from[1]]
  const length = Math.hypot(...along)
  // Two pieces that swap across the centre bend to opposite sides, so both arrows stay readable.
  const bend: Point = away > 4 ? [mid[0] + (out[0] / away) * 7, mid[1] + (out[1] / away) * 7] : [mid[0] - (along[1] / length) * 14, mid[1] + (along[0] / length) * 14]
  const last = Math.hypot(to[0] - bend[0], to[1] - bend[1])
  const heading: Point = [(to[0] - bend[0]) / last, (to[1] - bend[1]) / last]
  const size = dashed ? 6 : 8
  const wide = size * 0.62
  const base: Point = [to[0] - heading[0] * size, to[1] - heading[1] * size]
  const path = `M${from} Q${bend} ${base}`
  const head = [to, [base[0] - heading[1] * wide, base[1] + heading[0] * wide], [base[0] + heading[1] * wide, base[1] - heading[0] * wide]].join(' ')
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} stroke={GROUND} strokeWidth={dashed ? 4.4 : 6} />
      <polygon points={head} fill={GROUND} stroke={GROUND} strokeWidth="3" />
      <path d={path} stroke={colour} strokeWidth={dashed ? 2 : 2.8} strokeDasharray={dashed ? '1 4.5' : undefined} />
      <polygon points={head} fill={colour} />
    </g>
  )
}

const fill: Record<Fate['kind'], string> = { safe: SAFE, in: LIT, loose: LOOSE }

export function describeInsert({ fates }: InsertEffect) {
  const names = (wanted: (spot: string) => boolean) => TOP_SPOTS.filter((spot) => spot && wanted(spot)).map((spot) => SPOT_NAMES[spot].toLowerCase()).join(', ')
  return [
    `Stays put: ${names((spot) => fates[spot].kind === 'safe' && !fates[spot].quarters) || 'nothing'}.`,
    names((spot) => fates[spot].kind === 'safe' && Boolean(fates[spot].quarters)) && `Turns with the top: ${names((spot) => fates[spot].kind === 'safe' && Boolean(fates[spot].quarters))}.`,
    `Goes into the slot: ${names((spot) => fates[spot].kind === 'in')}.`,
    names((spot) => fates[spot].kind === 'loose') && `Knocked away: ${names((spot) => fates[spot].kind === 'loose')}.`
  ].filter(Boolean).join(' ')
}

/** The top layer from above, front at the bottom, with a small square for each slot. */
export function InsertMap({ effect, picked }: { effect: InsertEffect; picked: string[] }) {
  const { fates } = effect
  const moving = Object.entries(fates).filter(([spot, fate]) => fate.to !== spot && fate.kind !== 'in')
  return (
    <svg viewBox="0 0 130 130" width="100%" role="img" aria-label={describeInsert(effect)} style={{ display: 'block', maxWidth: 190 }}>
      <rect width="130" height="130" rx="12" fill={GROUND} />
      {TOP_SPOTS.map((spot) => {
        const [x, y] = corner(spot)
        return <rect key={spot} x={x} y={y} width={CELL} height={CELL} rx="6" fill={spot ? fill[fates[spot].kind] : GROUND} stroke={picked.includes(spot) && spot ? PICKED : 'none'} strokeWidth="3.5" />
      })}
      {INSERT_SLOTS.map((entry) => {
        const [x, y] = SLOT_AT[entry]
        return <rect key={entry} x={x - 6} y={y - 6} width="12" height="12" rx="3" fill={effect.slotsKept.includes(entry) ? SAFE : LIT} />
      })}
      {moving.sort(([, left], [, right]) => Number(right.kind === 'loose') - Number(left.kind === 'loose')).map(([spot, fate]) => (
        <Arrow key={spot} from={middle(spot)} to={middle(fate.to)} colour={fate.kind === 'loose' ? AWAY : LIT} dashed={fate.kind === 'loose'} />
      ))}
    </svg>
  )
}
