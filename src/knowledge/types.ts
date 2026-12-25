import type { PlanPreset } from '../coaching/plan'

export type GuideTopic = 'cross' | 'f2l' | 'look-ahead' | 'last-layer' | 'turning' | 'practice' | 'smart-cube'

/** Turns played on the 3D cube: `setup` from solved with yellow on top and green in front, then `moves`. */
export type Played = { setup: string; moves: string; note: string }

export type GuideBlock =
  | { kind: 'text'; heading?: string; text: string }
  | { kind: 'rule'; text: string }
  | { kind: 'steps'; heading?: string; steps: string[] }
  | { kind: 'cases'; heading?: string; cases: Array<{ id: string; note?: string }> }
  | ({ kind: 'play'; heading?: string } & Played)
  | { kind: 'compare'; heading?: string; before: Played & { title: string }; after: Played & { title: string } }

export type Guide = {
  id: string
  topic: GuideTopic
  title: string
  /** One sentence: what the reader can do after it. */
  line: string
  blocks: GuideBlock[]
  /** Ids from `SHEETS`. */
  sheets?: string[]
  drills?: Array<{ trainer: string; preset?: PlanPreset }>
  related?: string[]
  sources: Array<{ title: string; url: string }>
}

export type Word = {
  id: string
  word: string
  /** Other spellings a reader may search for. */
  also?: string[]
  meaning: string
  guide?: string
  sheet?: string
}
