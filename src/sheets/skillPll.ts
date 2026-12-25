import { Alg } from 'cubing/alg'
import { deriveTwoSidedRecognitionView } from '../domain/training'

export type Sticker = 'F' | 'R' | 'B' | 'L'

/**
 * The six side stickers seen on the front and right, left to right, for each angle a PLL can be
 * looked at from. Colours are written as if the near corner were already home, because only
 * which stickers match or are opposite tells cases apart.
 */
export const PLL_VIEWS: Record<string, string[]> = {
  'pll-aa': ['BBFRLB', 'LRFRBR', 'FRFRBB', 'LFFRRL'],
  'pll-ab': ['FLFRFB', 'LBFRLL', 'BFFRRB', 'LLFRFR'],
  'pll-e': ['BLFRFL', 'BRFRBL'],
  'pll-f': ['LRFRFL', 'BRFRFB', 'LBFRRR', 'FFFRLB'],
  'pll-ga': ['LFFRBL', 'BLFRFB', 'LBFRFR', 'FLFRBB'],
  'pll-gb': ['LRFRLL', 'BFFRLB', 'LRFRLR', 'FBFRLB'],
  'pll-gc': ['LRFRBL', 'BLFRRB', 'LLFRBR', 'FRFRLB'],
  'pll-gd': ['LBFRRL', 'BBFRFB', 'LBFRLR', 'FBFRFB'],
  'pll-h': ['FBFRLR'],
  'pll-ja': ['LLFRRL', 'BBFRRB', 'LLFRRR', 'FFFRRB'],
  'pll-jb': ['LFFRLL', 'BFFRBB', 'LFFRRR', 'FFFRBB'],
  'pll-na': ['BFFRLL'],
  'pll-nb': ['BBFRRL'],
  'pll-ra': ['LLFRFL', 'BRFRLB', 'LRFRFR', 'FLFRRB'],
  'pll-rb': ['LBFRFL', 'BRFRBB', 'LFFRBR', 'FRFRFB'],
  'pll-t': ['LLFRBL', 'BLFRBB', 'LFFRLR', 'FBFRRB'],
  'pll-ua': ['FRFRLR', 'FBFRRR', 'FFFRBR', 'FRFRBR'],
  'pll-ub': ['FLFRFR', 'FLFRRR', 'FFFRLR', 'FBFRFR'],
  'pll-v': ['BBFRFL', 'BRFRFL', 'BRFRLL', 'BFFRRL'],
  'pll-y': ['BBFRLL', 'BFFRBL', 'BLFRBL', 'BLFRRL'],
  'pll-z': ['FRFRFR', 'FLFRBR']
}

export type SideKind = 'bar' | 'lights' | 'block-left' | 'block-right' | 'none'
export type Look = 'bar' | 'two-lights' | 'one-lights' | 'two-blocks' | 'one-block' | 'none'
export type Relation = 'match' | 'opposite' | 'neighbours'
export type Cue = { between: [number, number]; relation: Relation }
export type PllView = { id: string; stickers: string; look: Look; pattern: string; cues: Cue[] }

export const LOOKS: Array<{ id: Look; title: string }> = [
  { id: 'bar', title: 'A solid bar' },
  { id: 'two-lights', title: 'Headlights on both sides' },
  { id: 'one-lights', title: 'Headlights on one side' },
  { id: 'two-blocks', title: 'A block on both sides' },
  { id: 'one-block', title: 'A block on one side' },
  { id: 'none', title: 'No block, no headlights' }
]

export function sideKind(side: string): SideKind {
  if (side[0] === side[1] && side[1] === side[2]) return 'bar'
  if (side[0] === side[2]) return 'lights'
  if (side[0] === side[1]) return 'block-left'
  return side[1] === side[2] ? 'block-right' : 'none'
}

function lookOf(kinds: SideKind[]): Look {
  if (kinds.includes('bar')) return 'bar'
  const lights = kinds.filter((kind) => kind === 'lights').length
  if (lights) return lights === 2 ? 'two-lights' : 'one-lights'
  const blocks = kinds.filter((kind) => kind !== 'none').length
  return blocks === 2 ? 'two-blocks' : blocks === 1 ? 'one-block' : 'none'
}

const ROUND = 'FRBL'

export function relation(stickers: string, [left, right]: [number, number]): Relation {
  const apart = Math.abs(ROUND.indexOf(stickers[left]) - ROUND.indexOf(stickers[right]))
  return apart === 0 ? 'match' : apart === 2 ? 'opposite' : 'neighbours'
}

export const cueHolds = (stickers: string, cue: Cue) => relation(stickers, cue.between) === cue.relation

const PAIRS = [0, 1, 2, 3, 4, 5].flatMap((left) => [0, 1, 2, 3, 4, 5].filter((right) => right > left).map((right): [number, number] => [left, right]))
const COST: Record<Relation, number> = { match: 0, opposite: 1, neighbours: 3 }

/** The fewest stickers to compare that leave only this case among the ones that share its pattern. */
function settle(stickers: string, rivals: string[]): Cue[] {
  if (!rivals.length) return []
  const cues = PAIRS.map((between): Cue => ({ between, relation: relation(stickers, between) })).sort((left, right) => COST[left.relation] - COST[right.relation])
  const search = (from: number, left: string[], size: number): Cue[] | undefined => {
    if (!left.length) return []
    if (!size) return undefined
    for (let index = from; index < cues.length; index += 1) {
      const kept = left.filter((rival) => cueHolds(rival, cues[index]))
      if (kept.length === left.length) continue
      const rest = search(index + 1, kept, size - 1)
      if (rest) return [cues[index], ...rest]
    }
    return undefined
  }
  for (let size = 1; size <= 3; size += 1) {
    const found = search(0, rivals, size)
    if (found) return found
  }
  throw new Error(`Nothing tells ${stickers} from its rivals`)
}

/** Written as if the near corner were home, the way `PLL_VIEWS` holds them. */
export const nearHome = (stickers: string) => [...stickers].map((letter) => ROUND[(ROUND.indexOf(letter) - ROUND.indexOf(stickers[2]) + 4) % 4]).join('')

/** An algorithm that opens by turning the top. The turn in the brackets already counts for it. */
export const withoutTopTurn = (algorithm: string) => algorithm.replace(/^(U['2]?'?\s+)+/, '')

const TOP_TURNS = [{ away: '', back: '' }, { away: 'U', back: "U'" }, { away: 'U2', back: 'U2' }, { away: "U'", back: 'U' }]

/** For each angle a case is seen from, the turn of the top that lines it up for this algorithm. */
export async function topTurnsFor(algorithm: string): Promise<Record<string, string>> {
  const setup = new Alg(algorithm).invert().toString()
  const turns: Record<string, string> = {}
  for (const { away, back } of TOP_TURNS) {
    const { front, right } = await deriveTwoSidedRecognitionView(`${setup} ${away}`)
    turns[nearHome([...front, ...right].join(''))] ??= back
  }
  return turns
}

const patternOf = (stickers: string) => [sideKind(stickers.slice(0, 3)), sideKind(stickers.slice(3))].join(' ')

let views: PllView[] | undefined

export function pllViews(): PllView[] {
  if (views) return views
  const all = Object.entries(PLL_VIEWS).flatMap(([id, seen]) => seen.map((stickers) => ({ id, stickers, pattern: patternOf(stickers) })))
  views = all.map((view) => ({
    ...view,
    look: lookOf(view.pattern.split(' ') as SideKind[]),
    cues: settle(view.stickers, all.filter((other) => other.id !== view.id && other.pattern === view.pattern).map((other) => other.stickers))
  }))
  return views
}

/** The patterns under one look, most views first. The order is the place on both sides of the sheet. */
export function patternsOf(look: Look): Array<{ pattern: string; views: PllView[] }> {
  const groups = new Map<string, PllView[]>()
  for (const view of pllViews()) if (view.look === look) groups.set(view.pattern, [...(groups.get(view.pattern) ?? []), view])
  return [...groups].map(([pattern, members]) => ({ pattern, views: members })).sort((left, right) => right.views.length - left.views.length)
}
