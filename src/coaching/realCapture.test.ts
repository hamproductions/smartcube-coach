import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CaptureSession, type CompletedCapture } from '../device/capture'
import { parseDeviceSession } from '../device/deviceRecorder'
import { moveOffsets } from '../device/recordCapture'
import { sessionSource } from '../device/sources'
import { segmentCfop } from '../domain/reconstruction'
import { gradeSolve, solveTrace } from './feedback'
import { STOP_MS, readSolve } from './reading'

async function captured(file: string) {
  const record = parseDeviceSession(readFileSync(join(__dirname, '../device/fixtures/user-sessions', file), 'utf8'))
  const captures: CompletedCapture[] = []
  const session = new CaptureSession((capture) => { captures.push(capture) })
  await session.setScramble(record.scramble ?? '')
  const handle = await sessionSource(record, { delayMs: 0 }).start(async (event) => {
    if (event.type === 'MOVE') await session.handleMove(event.move, event.cubeTimestamp ?? null, event.localTimestamp ?? event.timestamp)
  }, () => undefined)
  await handle.done
  return captures
}

describe('coaching from a recorded QiYi cube', () => {
  it.each(['cube-session-QY-QYSC-S-23C0-2026-08-03T08-31-36.json', 'cube-session-QY-QYSC-S-23C0-2026-08-03T08-56-22.json'])('reads the pauses that are in the packets of %s', async (file) => {
    const [capture] = await captured(file)
    const stages = await segmentCfop(capture.scramble, capture.events, 'real')
    const solve = { id: 'real', moves: capture.moves, moveOffsetsMs: moveOffsets(capture.events) }
    const gaps = solve.moveOffsetsMs!.slice(1).map((at, index) => at - solve.moveOffsetsMs![index])
    const reading = readSolve(solve, stages)!
    const pairs = stages.filter((stage) => stage.name.startsWith('F2L')).sort((left, right) => left.startEvent - right.startEvent)
    expect(pairs).toHaveLength(4)
    for (const [index, pair] of pairs.entries()) {
      if (index && gaps[pair.startEvent - 1] >= STOP_MS) expect(reading.pairStops).toContain(index + 1)
    }
    const verdict = gradeSolve(solve, stages, 'flow')
    expect(verdict.stops).toBe(reading.pairStops.length)
    expect(verdict.clean).toBe(reading.pairStops.length <= 1)
    expect(solveTrace(solve, stages)?.joins).toHaveLength(1 + pairs.filter((pair) => pair.moveCount > 0).length)
    expect(solveTrace(solve, stages)?.joins.flatMap((join) => join.pair ?? [])).toEqual(pairs.filter((pair) => pair.moveCount > 0).map((_, index) => index + 1))
  })
})
