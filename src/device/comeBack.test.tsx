import { act, cleanup, render, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { KPattern } from 'cubing/kpuzzle'
import { patternToFacelets, solvedPattern } from '../domain/cubedex/cubeUtils'
import type { CubeEvent, CubeInputHandle, CubeInputSource } from './inputSource'
import * as app from './CubeConnection'
import { PLACE_LOST, SOLVE_LOST } from './catchUp'

const known = vi.hoisted(() => ({ source: undefined as unknown }))
vi.mock('./sources', () => ({ lastCubeSource: async () => known.source, forgetLastCube: () => { known.source = undefined } }))

let link: app.CubeConnectionValue
const Probe = () => { link = app.useCubeConnection(); return null }

async function openApp(source?: CubeInputSource) {
  cleanup()
  known.source = source
  render(<app.CubeConnectionProvider><Probe /></app.CubeConnectionProvider>)
  await waitFor(() => expect(app.currentTargetScramble()).not.toBe(''))
}

/** A cube with a state of its own, which keeps moving when nobody listens. */
class FakeCube {
  state!: KPattern
  asleep = false
  /** Set to make the next connection wait, like a sleeping cube the phone keeps calling. */
  hold?: Promise<void>
  stopped = 0
  /** Turned right after the first report, before the app is ready for them. */
  greet = ''
  readonly id = `cube-${Math.random()}`
  starts = 0
  private emit?: (event: CubeEvent) => void | Promise<void>
  readonly source: CubeInputSource = {
    id: 'bluetooth', label: 'Fake',
    start: async (onEvent) => {
      this.starts += 1
      if (this.asleep) throw new Error('out of reach')
      await this.hold
      this.emit = onEvent
      const handle: CubeInputHandle = {
        name: 'GANi4_0001', protocol: 'fake', mac: '', capabilities: { facelets: true }, provenance: 'cube', deviceId: this.id, resume: this.source,
        requestState: async () => { await this.report(); const { greet } = this; this.greet = ''; await this.turn(greet) },
        stop: async () => { this.stopped += 1; if (this.emit === onEvent) this.emit = undefined }
      }
      return handle
    }
  }
  get speaks() { return this.emit }
  async report() { await this.emit?.({ type: 'FACELETS', facelets: patternToFacelets(this.state), timestamp: 0 }) }
  async turn(alg: string) {
    for (const move of alg.split(' ').filter(Boolean).flatMap((entry) => (entry.endsWith('2') ? [entry[0], entry[0]] : [entry]))) {
      this.state = this.state.applyMove(move)
      const at = performance.now()
      await this.emit?.({ type: 'MOVE', move, face: 0, direction: 1, timestamp: at, localTimestamp: at, cubeTimestamp: at })
    }
  }
  async drop() {
    const emit = this.emit
    this.emit = undefined
    await emit?.({ type: 'DISCONNECT', timestamp: 0 })
  }
}

const where = () => patternToFacelets(app.trackedPattern()!)
const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 60)) })

async function connected() {
  const cube = new FakeCube()
  cube.state = await solvedPattern()
  await openApp()
  await act(async () => { await link.disconnect() })
  await act(async () => { await link.connect(cube.source) })
  await act(async () => { await cube.report(); await cube.report() })
  await settle()
  return cube
}

const back = (cube: FakeCube) => waitFor(() => { expect(link.handle?.name).toBe('GANi4_0001'); expect(cube.starts).toBeGreaterThan(1) }, { timeout: 8000 })

beforeEach(() => localStorage.clear())

describe('a cube that comes back', () => {
  it('returns by itself after a drop, and turns made meanwhile are caught up', async () => {
    const cube = await connected()
    await act(async () => { await cube.drop() })
    expect(link.handle).toBeUndefined()
    expect(link.status).toContain('Turn a side and it comes back')
    await cube.turn("R F2 D' L B U2 R'")
    await back(cube)
    await settle()
    await waitFor(() => expect(where()).toBe(patternToFacelets(cube.state)))
    await act(async () => { await cube.turn("R U'") })
    await waitFor(() => expect(where()).toBe(patternToFacelets(cube.state)))
  })

  it('keeps trying while the cube sleeps', async () => {
    const cube = await connected()
    cube.asleep = true
    await act(async () => { await cube.drop() })
    await waitFor(() => expect(cube.starts).toBeGreaterThan(2), { timeout: 8000 })
    expect(link.searching).toBe(true)
    cube.asleep = false
    await back(cube)
    await waitFor(() => expect(link.searching).toBe(false))
  })

  it('goes on with a solve when nothing was missed, and drops it when turns are missing', async () => {
    const cube = await connected()
    const scramble = app.currentTargetScramble()
    await act(async () => { await cube.turn(scramble) })
    await waitFor(() => expect(app.ensureSharedCapture().snapshot.status).toBe('ready'))
    await act(async () => { await cube.turn('R U'); await cube.report() })
    await settle()
    expect(app.ensureSharedCapture().snapshot.status).toBe('solving')
    await act(async () => { await cube.drop() })
    await back(cube)
    await settle()
    expect(app.ensureSharedCapture().snapshot).toMatchObject({ status: 'solving', solveMoves: ['R', 'U'] })

    const starts = cube.starts
    await act(async () => { await cube.drop() })
    await cube.turn("F D'")
    await waitFor(() => { expect(cube.starts).toBeGreaterThan(starts); expect(link.status).toBe(SOLVE_LOST) }, { timeout: 8000 })
    expect(app.ensureSharedCapture().snapshot.status).toBe('scrambling')
    expect(where()).toBe(patternToFacelets(cube.state))
  })

  it('does not start the clock with turns of a solve nobody heard', async () => {
    const cube = await connected()
    const turns = app.currentTargetScramble().split(' ')
    await act(async () => { await cube.turn(turns.slice(0, -1).join(' ')); await cube.report() })
    await settle()
    await act(async () => { await cube.drop() })
    await cube.turn(`${turns.at(-1)} ${turns.at(-1)![0] === 'R' ? 'U' : 'R'}`)
    await back(cube)
    await waitFor(() => expect(link.status).toBe(SOLVE_LOST), { timeout: 8000 })
    expect(app.ensureSharedCapture().snapshot).toMatchObject({ status: 'scrambling', solveMoves: [] })
    expect(where()).toBe(patternToFacelets(cube.state))
  })

  it('starts the solve when its first turns arrive while the cube is still connecting', async () => {
    const cube = await connected()
    const turns = app.currentTargetScramble().split(' ')
    await act(async () => { await cube.turn(turns.slice(0, -1).join(' ')); await cube.report() })
    await settle()
    await act(async () => { await cube.drop() })
    cube.greet = `${turns.at(-1)} ${turns.at(-1)![0] === 'R' ? 'U' : 'R'}`
    await back(cube)
    await waitFor(() => expect(app.ensureSharedCapture().snapshot).toMatchObject({ status: 'solving', solveMoves: [turns.at(-1)![0] === 'R' ? 'U' : 'R'] }))
  })

  it('says so when it cannot know where the cube is', async () => {
    const cube = await connected()
    await act(async () => { await cube.drop() })
    localStorage.clear()
    await back(cube)
    await waitFor(() => expect(link.status).toBe(PLACE_LOST), { timeout: 8000 })
  })

  it('counts every turn once when Connect is pressed while it is already looking', async () => {
    const cube = await connected()
    let wake = () => undefined as void
    cube.hold = new Promise((resolve) => { wake = resolve })
    await act(async () => { await cube.drop() })
    await waitFor(() => expect(cube.starts).toBe(2), { timeout: 8000 })
    let pressed: Promise<unknown> | undefined
    act(() => { pressed = link.connect(cube.source) })
    await act(async () => { wake(); await pressed })
    await settle()
    const heard: string[] = []
    const stop = app.subscribeResolvedMoves((resolved) => { heard.push(resolved.move) })
    await act(async () => { await cube.turn('R U') })
    stop()
    expect(heard).toEqual(['R', 'U'])
    expect(cube.stopped).toBe(0)
  })

  it('goes on looking when the picker is closed without a choice', async () => {
    const cube = await connected()
    cube.asleep = true
    await act(async () => { await cube.drop() })
    await waitFor(() => expect(cube.starts).toBeGreaterThan(1), { timeout: 8000 })
    const closed: CubeInputSource = { id: 'bluetooth', label: '', start: async () => { throw new Error('Device picker closed') } }
    await act(async () => { await link.connect(closed).catch(() => undefined) })
    cube.asleep = false
    await waitFor(() => expect(link.handle?.deviceId).toBe(cube.id), { timeout: 8000 })
  })

  it('takes the turn that woke the cube as the first of the scramble', async () => {
    const cube = await connected()
    const [first, ...rest] = app.currentTargetScramble().split(' ')
    await act(async () => { await cube.drop() })
    await cube.turn(first)
    await back(cube)
    await waitFor(() => expect(app.ensureSharedCapture().snapshot).toMatchObject({ status: 'scrambling', matchedIndex: 1, offTrack: false }))
    expect(app.currentTargetScramble()).toBe([first, ...rest].join(' '))
  })

  it('counts turns made right after a solve once', async () => {
    const cube = await connected()
    const scramble = app.currentTargetScramble()
    await act(async () => { await cube.turn(scramble) })
    await waitFor(() => expect(app.ensureSharedCapture().snapshot.status).toBe('ready'))
    const solution = scramble.split(' ').reverse().map((move) => (move.endsWith("'") ? move[0] : move.endsWith('2') ? move : `${move}'`)).join(' ')
    await act(async () => { await cube.turn(`${solution} U R`) })
    await waitFor(() => expect(app.currentTargetScramble()).not.toBe(scramble), { timeout: 8000 })
    await settle()
    await act(async () => { await cube.turn(app.currentTargetScramble()) })
    await waitFor(() => expect(app.ensureSharedCapture().snapshot.status).toBe('ready'), { timeout: 8000 })
    expect(where()).toBe(patternToFacelets(cube.state))
    const { startAlg, scrambleMoves } = app.ensureSharedCapture().snapshot
    const believed = (await solvedPattern()).applyAlg([startAlg ?? '', ...scrambleMoves].join(' '))
    expect(patternToFacelets(believed)).toBe(patternToFacelets(cube.state))
  })

  it('keeps the cube the solver chose when the old one wakes up later', async () => {
    const old = await connected()
    let wake = () => undefined as void
    old.hold = new Promise((resolve) => { wake = resolve })
    await act(async () => { await old.drop() })
    await waitFor(() => expect(old.starts).toBe(2), { timeout: 8000 })
    const other = new FakeCube()
    other.state = await solvedPattern()
    await act(async () => { await link.connect(other.source) })
    await act(async () => { wake(); await new Promise((resolve) => setTimeout(resolve, 60)) })
    expect(link.handle?.deviceId).toBe(other.id)
    expect(old.stopped).toBe(1)
    expect(link.searching).toBe(false)
  })

  it('stays away after the solver disconnected it, also when a last word arrives and the app opens again', async () => {
    const cube = await connected()
    known.source = cube.source
    const emit = cube.speaks
    await act(async () => { await link.disconnect(); await emit?.({ type: 'DISCONNECT', timestamp: 0 }) })
    await openApp(known.source as CubeInputSource | undefined)
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 900)) })
    expect(cube.starts).toBe(1)
    expect(link.handle).toBeUndefined()
  })

  it('connects the last cube when the app opens, and picks up where it stands', async () => {
    const cube = await connected()
    await act(async () => { await cube.turn('R D'); await cube.report() })
    await settle()
    cleanup()
    await cube.turn("L2 F'")
    await openApp(cube.source)
    await back(cube)
    await waitFor(() => expect(where()).toBe(patternToFacelets(cube.state)), { timeout: 8000 })
  })

  it('keeps the scramble when its first turn wakes the cube as the app opens', async () => {
    const cube = await connected()
    cleanup()
    let wake = () => {}
    cube.hold = new Promise<void>((resolve) => { wake = resolve })
    await openApp(cube.source)
    const scramble = app.currentTargetScramble()
    await cube.turn(scramble.split(' ')[0])
    wake()
    await back(cube)
    await waitFor(() => expect(where()).toBe(patternToFacelets(cube.state)), { timeout: 8000 })
    await settle()
    expect(app.currentTargetScramble()).toBe(scramble)
  })
})
