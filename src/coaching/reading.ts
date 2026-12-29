import type { SolveRecord, StageRecord } from '../domain/models'

export const STOP_MS = 500

export type StageReading = { name: string; entryMs: number; stopsInside: number; stage: StageRecord }

export type SolveReading = {
  solveId: string
  crossStops: number
  pairStops: number[]
  /** The still time before each pair begins, long or short: up to its first turn of a side. */
  pairWaits: number[]
  /** How much of those waits lies inside the pairs, after a turn of the top that was made while looking. */
  lookedMs: number
  longestPairStop?: { pair: number; ms: number }
  oll?: StageReading
  pll?: StageReading
}

export const order = (left: StageRecord, right: StageRecord) => left.startEvent - right.startEvent || left.name.localeCompare(right.name)

/**
 * Turning the finished cross into line comes before the pause, so those turns belong to the cross and
 * the pause after them is the one before the first pair. Zero when the longer pause came before them.
 */
export function crossAlignment(solve: Pick<SolveRecord, 'moves' | 'moveOffsetsMs'>, firstPair: Pick<StageRecord, 'startEvent' | 'endEvent' | 'moveCount'> | undefined) {
  const { moves, moveOffsetsMs: offsets } = solve
  if (!moves || !offsets || !firstPair?.moveCount) return 0
  const start = firstPair.startEvent
  const face = moves[start]?.[0]
  let turns = 0
  while (start + turns < firstPair.endEvent && moves[start + turns]?.[0] === face) turns += 1
  if (!turns || turns > 2) return 0
  const before = start > 0 ? offsets[start] - offsets[start - 1] : 0
  const after = offsets[start + turns] - offsets[start + turns - 1]
  return after >= STOP_MS && after > before ? turns : 0
}

const OPPOSITE: Record<string, string> = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' }
/** From fewer turns nobody can tell which side is on top. */
const ENOUGH_TURNS = 12

/** The side of the last layer. Of 986 solves whose cross colour was known, it was the side turned most during the pairs in all. */
export function topSide(moves: string[] | undefined, pairs: StageRecord[]) {
  const counts = new Map<string, number>()
  const turned = pairs.flatMap((stage) => moves?.slice(stage.startEvent, stage.endEvent + 1) ?? [])
  if (turned.length < ENOUGH_TURNS) return undefined
  for (const [side] of turned) if (side in OPPOSITE) counts.set(side, (counts.get(side) ?? 0) + 1)
  return [...counts].sort((left, right) => right[1] - left[1])[0]?.[0]
}

export function readSolve(solve: Pick<SolveRecord, 'id' | 'moveOffsetsMs' | 'moves'>, stages: StageRecord[]): SolveReading | undefined {
  const offsets = solve.moveOffsetsMs
  if (!offsets?.length || !stages.some((stage) => stage.name === 'Cross')) return undefined
  const read = (stage: StageRecord): StageReading => {
    const gap = (index: number) => (index <= 0 || index >= offsets.length ? 0 : offsets[index] - offsets[index - 1])
    let stopsInside = 0
    for (let index = stage.startEvent + 1; index <= stage.endEvent; index += 1) if (gap(index) >= STOP_MS) stopsInside += 1
    return { name: stage.name, entryMs: stage.moveCount ? gap(stage.startEvent) : 0, stopsInside, stage }
  }
  const ordered = [...stages].sort(order).map(read)
  const cross = ordered.find((entry) => entry.name === 'Cross')!
  const pairs = ordered.filter((entry) => entry.name.startsWith('F2L'))
  const top = topSide(solve.moves, pairs.map((entry) => entry.stage))
  /** Turning the top, or the cross into line, is still looking. The pair begins with the first other side. */
  const lead = ({ startEvent, endEvent }: StageRecord, isFirst: boolean) => {
    let turns = 0
    while (top && startEvent + turns < endEvent && [top, isFirst && OPPOSITE[top]].includes(solve.moves?.[startEvent + turns]?.[0] ?? '')) turns += 1
    return turns
  }
  let lookedMs = 0
  for (const [index, { stage, entryMs, stopsInside, ...entry }] of pairs.entries()) {
    const aligned = index || top ? 0 : crossAlignment(solve, stage)
    const turns = aligned || lead(stage, !index)
    const waits = Array.from({ length: turns }, (_, turn) => offsets[stage.startEvent + turn + 1] - offsets[stage.startEvent + turn]).filter((ms) => ms >= STOP_MS)
    const looked = waits.reduce((sum, ms) => sum + ms, 0)
    lookedMs += looked
    pairs[index] = { ...entry, stage, entryMs: aligned ? looked : entryMs + looked, stopsInside: stopsInside - waits.length }
  }
  const stopped = pairs.map((entry, index) => ({ pair: index + 1, ms: entry.entryMs })).filter((entry) => entry.ms >= STOP_MS)
  return {
    solveId: solve.id,
    crossStops: cross.stopsInside,
    pairStops: stopped.map((entry) => entry.pair),
    pairWaits: pairs.map((entry) => entry.entryMs),
    lookedMs,
    longestPairStop: stopped.reduce<{ pair: number; ms: number } | undefined>((worst, entry) => (!worst || entry.ms > worst.ms ? entry : worst), undefined),
    oll: ordered.find((entry) => entry.name === 'OLL' && entry.stage.moveCount > 0),
    pll: ordered.find((entry) => entry.name === 'PLL' && entry.stage.moveCount > 0)
  }
}

/** A stop is relative to the pace being turned, so a deliberately slow rep is not all stops. */
function stopThreshold(gaps: number[]) {
  const sorted = gaps.filter((gap) => gap > 0).sort((left, right) => left - right)
  if (!sorted.length) return STOP_MS
  return Math.max(STOP_MS, sorted[Math.floor(sorted.length / 2)] * 2.2)
}

export function stopsIn(times: number[]) {
  const gaps = times.slice(1).map((time, index) => time - times[index])
  const threshold = stopThreshold(gaps)
  return gaps.flatMap((gap, index) => (gap >= threshold ? [{ after: index + 1, ms: gap }] : []))
}
