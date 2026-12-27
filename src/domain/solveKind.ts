import type { SolveRecord, StageRecord } from './models'
import { DEFAULT_SESSION_ID } from './sessions'

export type SolveKind = typeof DEFAULT_SESSION_ID | 'slow' | 'one-handed'
export const KINDS: Array<{ id: SolveKind; name: string }> = [{ id: DEFAULT_SESSION_ID, name: 'Normal' }, { id: 'slow', name: 'Slow' }, { id: 'one-handed', name: 'One-handed' }]
export const isKind = (id: string | null | undefined): id is SolveKind => KINDS.some((kind) => kind.id === id)
export const kindOf = (solve: Pick<SolveRecord, 'sessionId'>): SolveKind => (isKind(solve.sessionId) ? solve.sessionId : DEFAULT_SESSION_ID)

/** The solves of one kind with their stages, so that no average and no advice mixes them. */
export function ofKind(solves: SolveRecord[], stages: StageRecord[], kind: SolveKind = DEFAULT_SESSION_ID) {
  const mine = solves.filter((solve) => kindOf(solve) === kind)
  if (mine.length === solves.length) return { solves, stages }
  const others = new Set(solves.filter((solve) => kindOf(solve) !== kind).map((solve) => solve.id))
  return { solves: mine, stages: stages.filter((stage) => !others.has(stage.solveId)) }
}

export const SITTING_GAP_MS = 45 * 60_000
const STOP_MS = 500
const USUAL = 100
const ENOUGH = 25
/**
 * Checked on 3,978 solves whose kind was known. Two one-handed solves in a row were found every time and nothing else was
 * taken for them. Slow solves mostly cannot be told from normal ones, so only a very slow five is asked about.
 */
const ONE_HANDED = { time: 1.5, stops: 2, inARow: 2 }
const TWO_HANDED = { time: 1.25, stops: 1.5 }
const SLOW = { speed: 0.85, each: 0.92, inARow: 5 }

/** The usual pace changes slowly, so it is not worked out again for every solve of a long history. */
const REFRESH = 5
const NOBODY: ReadonlySet<string> = new Set()

type Pace = { ms: number; stops: number; speed: number }
export type KindOffer = { to: SolveKind; ids: string[]; /** When the last of them ended. */ upTo: number }

function paceOf(solve: SolveRecord): Pace | undefined {
  const offsets = solve.moveOffsetsMs
  if (!offsets || offsets.length < 20) return undefined
  const gaps = offsets.slice(1).map((at, index) => at - offsets[index])
  const turning = gaps.filter((gap) => gap < STOP_MS)
  return { ms: offsets[offsets.length - 1], stops: gaps.length - turning.length, speed: turning.length / Math.max(1, turning.reduce((sum, gap) => sum + gap, 0)) }
}

const middle = (values: number[]) => [...values].sort((left, right) => left - right)[values.length >> 1]
const usualOf = (paces: Pace[]): Pace | undefined => (paces.length < ENOUGH ? undefined : { ms: middle(paces.map((pace) => pace.ms)), stops: middle(paces.map((pace) => pace.stops)), speed: middle(paces.map((pace) => pace.speed)) })
const isOneHanded = (pace: Pace, usual: Pace) => pace.ms > usual.ms * ONE_HANDED.time && pace.stops > usual.stops * ONE_HANDED.stops

const oldestFirst = (solves: SolveRecord[]) => [...solves].sort((left, right) => left.endedAt - right.endedAt)
const offer = (to: SolveKind, solves: SolveRecord[]): KindOffer => ({ to, ids: solves.map((solve) => solve.id), upTo: solves[solves.length - 1].endedAt })

/** The solves made one after another up to the last one, oldest first. */
function sittingOf(solves: SolveRecord[], now: number) {
  const sitting: SolveRecord[] = []
  let after = now
  for (const solve of oldestFirst(solves).reverse()) {
    if (after - solve.endedAt >= SITTING_GAP_MS) break
    sitting.unshift(solve)
    after = solve.startedAt
  }
  return sitting
}

/**
 * What the last solves look like, when that is another kind than the one that is set. It names the whole unbroken run,
 * because nobody answers with both hands on the cube. After a no it is quiet for the rest of the sitting.
 */
export function offerNow(solves: SolveRecord[], kind: SolveKind, now: number, refused: ReadonlySet<string> = NOBODY): KindOffer | undefined {
  if (kind === 'slow') return undefined
  const sitting = sittingOf(solves.filter((solve) => kindOf(solve) === kind), now)
  if (sitting.length < ONE_HANDED.inARow || sitting.some((solve) => refused.has(solve.id))) return undefined
  const normal = oldestFirst(solves.filter((solve) => kindOf(solve) === DEFAULT_SESSION_ID))
  const run = (count: number, test: (pace: Pace, usual: Pace) => boolean, isEnough: (paces: Pace[], usual: Pace) => boolean = () => true) => {
    const last = sitting.slice(-count)
    const usual = last.length === count ? usualOf(normal.filter((solve) => solve.endedAt < last[0].endedAt).slice(-USUAL).flatMap((solve) => paceOf(solve) ?? [])) : undefined
    if (!usual) return undefined
    const matches = (solve: SolveRecord) => { const pace = paceOf(solve); return pace !== undefined && test(pace, usual) }
    if (!last.every(matches) || !isEnough(last.map((solve) => paceOf(solve)!), usual)) return undefined
    let from = sitting.length - count
    while (from > 0 && matches(sitting[from - 1])) from -= 1
    return sitting.slice(from)
  }
  if (kind === 'one-handed') {
    const back = run(ONE_HANDED.inARow, (pace, usual) => pace.ms < usual.ms * TWO_HANDED.time && pace.stops < usual.stops * TWO_HANDED.stops)
    return back && offer(DEFAULT_SESSION_ID, back)
  }
  const oneHanded = run(ONE_HANDED.inARow, isOneHanded)
  if (oneHanded) return offer('one-handed', oneHanded)
  const slow = run(SLOW.inARow, (pace, usual) => pace.speed < usual.speed * SLOW.each, (paces, usual) => middle(paces.map((pace) => pace.speed)) < usual.speed * SLOW.speed)
  return slow && offer('slow', slow)
}

/** Solves from before there were kinds, which look one-handed. Only offered, never moved by itself. */
export function offerForHistory(solves: SolveRecord[], refused: ReadonlySet<string> = NOBODY): KindOffer | undefined {
  const found: SolveRecord[] = []
  const paces: Pace[] = []
  let usual: Pace | undefined
  let run: SolveRecord[] = []
  const close = () => {
    if (run.length >= ONE_HANDED.inARow) found.push(...run)
    run = []
  }
  for (const solve of oldestFirst(solves.filter((entry) => kindOf(entry) === DEFAULT_SESSION_ID))) {
    const pace = paceOf(solve)
    if (!pace) continue
    if (run.length && solve.startedAt - run[run.length - 1].endedAt > SITTING_GAP_MS) close()
    if (usual && isOneHanded(pace, usual)) {
      if (refused.has(solve.id)) close()
      else run.push(solve)
      continue
    }
    close()
    paces.push(pace)
    if (paces.length % REFRESH === 0) usual = usualOf(paces.slice(-USUAL))
  }
  close()
  return found.length ? offer('one-handed', found) : undefined
}
