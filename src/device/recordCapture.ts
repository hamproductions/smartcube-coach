import { createId } from '../domain/ids'
import { kindForSolve } from './currentKind'
import { ANALYSIS_VERSION, PENDING_ANALYSIS, type SolveRecord, type StageRecord } from '../domain/models'
import { analyseSolve } from '../domain/analyseOffThread'
import { repositories, updateSolve } from '../storage/database'
import { saveSolve } from '../storage/saveSolve'
import type { CompletedCapture } from './capture'

// Recording a finished solve belongs to the application, not to a page. While the solve
// route owned this, a solve finished on any other screen completed in the capture engine
// and was then thrown away — the cube is tracked app-wide, so its results must be too.
const savedListeners = new Set<(solve: SolveRecord) => void>()

export function subscribeSolveSaved(listener: (solve: SolveRecord) => void) {
  savedListeners.add(listener)
  return () => { savedListeners.delete(listener) }
}

export type RecordedSolve = { record: SolveRecord; stages: StageRecord[]; completed: CompletedCapture }

const recordedListeners = new Set<(recorded: RecordedSolve) => void>()

/** Fires once per captured solve with everything the capture engine measured, not just what the history keeps. */
export function subscribeSolveRecorded(listener: (recorded: RecordedSolve) => void) {
  recordedListeners.add(listener)
  return () => { recordedListeners.delete(listener) }
}

/**
 * A solve whose stages were rewritten reaches the open screens the same way a fresh save
 * does. Without this the analysis upgrade lands in storage while the breakdown on screen
 * keeps showing what it read at mount, so the coaching only appears on the next reload.
 */
export function announceSolveUpdated(record: SolveRecord) {
  for (const listener of savedListeners) listener(record)
}

// Move timestamps can be monotonic (performance.now) rather than wall clock, depending on
// the source. Stored straight through, a solve then dates to January 1 1970 in the session
// rail. The duration is what the capture measured; only the epoch it sits on is fixed here.
const EARLIEST_PLAUSIBLE_EPOCH_MS = 1_000_000_000_000

export function toWallClock(startedAt: number, endedAt: number) {
  // Both ends must look like wall clock. Checking only the end let a solve whose first move
  // carried a monotonic timestamp and whose last move fell back to Date.now() through
  // unchanged — a duration of decades.
  if (startedAt >= EARLIEST_PLAUSIBLE_EPOCH_MS && endedAt >= EARLIEST_PLAUSIBLE_EPOCH_MS) {
    return { startedAt, endedAt }
  }
  // Clamped: a pair built from two different clocks yields a nonsense span, and a solve is
  // never an hour long. Better a bounded value than a duration of decades in the history.
  const durationMs = Math.min(Math.max(0, endedAt - startedAt), 60 * 60 * 1000)
  const now = Date.now()
  return { startedAt: now - durationMs, endedAt: now }
}

/**
 * Move timestamps can be the cube's own monotonic clock, so they are stored relative to the
 * first move rather than as absolute times. A stream whose clock runs backwards is dropped
 * rather than stored: a negative offset would replay as an instant jump and read as real.
 */
export function moveOffsets(events: Array<{ timestamp: number }>): number[] | undefined {
  if (events.length === 0) return undefined
  const first = events[0].timestamp
  const offsets = events.map((event) => Math.round(event.timestamp - first))
  if (offsets.some((offset, index) => offset < 0 || (index > 0 && offset < offsets[index - 1]))) return undefined
  return offsets
}

/** Saves the solve at once. Its stages follow after `rearmed`, so the next scramble never waits for them. */
/** More than a few missed turns are a way there, not the turns that were made: the time counts, but there is nothing to learn from them. */
const FEW_MISSED = 3

export async function recordCompletedCapture(completed: CompletedCapture, rearmed?: Promise<unknown>) {
  const ready = rearmed?.catch(() => undefined)
  const { startedAt, endedAt } = toWallClock(completed.startedAt, completed.endedAt)
  const missed = completed.missedTurns ?? 0
  const isReadable = missed <= FEW_MISSED
  const record: SolveRecord = {
    id: createId(),
    sessionId: kindForSolve(),
    puzzle: '3x3x3',
    scramble: completed.scramble,
    scrambleGenerator: 'cubing.js-333',
    startedAt,
    endedAt,
    penalty: completed.penalty,
    analysisVersion: isReadable ? PENDING_ANALYSIS : ANALYSIS_VERSION,
    rawEventIds: [],
    moves: completed.moves,
    // The rhythm of the solve, kept as offsets from the first move so playback can run at
    // the speed it was actually turned. Raw events are not persisted, so without this the
    // real timing is gone the moment the capture ends.
    moveOffsetsMs: isReadable ? moveOffsets(completed.events) : undefined,
    gyro: completed.gyro,
    gyroReference: completed.gyroReference,
    deviceId: completed.deviceName,
    source: 'cube',
    stateVerified: true,
    verificationDetail: missed ? `state-verified capture, ${missed} turns missed while contact was lost` : 'state-verified capture'
  }
  await saveSolve(record)
  await ready
  if (!isReadable) {
    announceSolveUpdated(record)
    return record
  }
  try {
    const stages = await analyseSolve(completed.scramble, completed.events, record.id)
    await Promise.all(stages.map((stage) => repositories.stages.put(stage)))
    const analysed = await updateSolve(record.id, (current) => ({ ...current, analysisVersion: ANALYSIS_VERSION }))
    if (!analysed) {
      await Promise.all(stages.map((stage) => repositories.stages.remove(stage.id)))
      return record
    }
    for (const listener of savedListeners) listener(analysed)
    for (const listener of recordedListeners) listener({ record: analysed, stages, completed })
    return analysed
  } catch (error) {
    announceSolveUpdated(record)
    throw error
  }
}
