import { describe, expect, it } from 'vitest'
import { CaptureSession, type CompletedCapture } from '../capture'
import type { CubeEvent } from '../inputSource'
import { CubedexMoveTracker } from './moveTracker'

const turn = (move: string, at: number) => ({ type: 'MOVE', move, face: 0, direction: 1, timestamp: at, localTimestamp: at, cubeTimestamp: at }) as unknown as CubeEvent

describe('turns reach the app at once', () => {
  it('hands on both halves of a slice without waiting for a timer', async () => {
    const seen: string[] = []
    const tracker = new CubedexMoveTracker((resolved) => { seen.push(resolved.move) })
    await tracker.reset()
    void tracker.handleEvent(turn('R', 0))
    expect(seen).toEqual(['R'])
    void tracker.handleEvent(turn("L'", 20))
    expect(seen).toEqual(['R', "L'"])
  })

  it('keeps every turn of a packet that arrives before the cube is known', async () => {
    const tracker = new CubedexMoveTracker(() => undefined)
    await Promise.all(['R', 'U', "F'"].map((move, at) => tracker.handleEvent(turn(move, at))))
    const expected = new CubedexMoveTracker(() => undefined)
    await expected.reset()
    for (const [at, move] of ['R', 'U', "F'"].entries()) await expected.handleEvent(turn(move, at))
    expect(tracker.pattern!.isIdentical(expected.pattern!)).toBe(true)
  })

  it('saves a solve without the turns that came in the same packet as its last one', async () => {
    const saved: CompletedCapture[] = []
    const capture = new CaptureSession((done) => { saved.push(done) })
    await capture.setScramble('R U')
    await capture.handleMove('R', 0, 0)
    await capture.handleMove('U', 1, 1)
    await capture.handleMove("U'", 100, 100)
    await Promise.all([capture.handleMove("R'", 200, 200), capture.handleMove('F', 201, 201)])
    expect(saved).toHaveLength(1)
    expect(saved[0].moves).toEqual(["U'", "R'"])
    expect(saved[0].events.map((event) => event.timestamp)).toEqual([100, 200])
    await capture.setScramble('F D')
    expect(capture.snapshot.scrambleMoves).toEqual(['F'])
  })

  it('starts the solve when the last scramble turn and the first solve turns come in one packet', async () => {
    const saved: CompletedCapture[] = []
    const capture = new CaptureSession((done) => { saved.push(done) })
    await capture.setScramble('R U')
    await capture.handleMove('R', 0, 0)
    await Promise.all(['U', 'F', "F'", "U'"].map((move, index) => capture.handleMove(move, index, 100 + index)))
    expect(capture.snapshot).toMatchObject({ status: 'solving', scrambleMoves: ['R', 'U'], solveMoves: ['F', "F'", "U'"], startedAt: 101 })
    await capture.handleMove("R'", 900, 900)
    expect(saved[0]).toMatchObject({ moves: ['F', "F'", "U'", "R'"], startedAt: 101, endedAt: 900 })
  })
})
