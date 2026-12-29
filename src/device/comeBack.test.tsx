import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { KPattern } from 'cubing/kpuzzle'
import { patternToFacelets, solvedPattern } from '../domain/cubedex/cubeUtils'
import type { CubeEvent, CubeInputHandle, CubeInputSource } from './inputSource'
import * as app from './CubeConnection'
import { KEPT_AS_DNF, PLACE_LOST, SOLVE_LOST } from './catchUp'
import { readConnectionLog } from './connectionLog'
import { REST_MS, RESTING } from './cubeLink'
import { clearDatabase, repositories } from '../storage/database'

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
  /** How long it takes to let go. */
  stopping = 0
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
        stop: async () => { this.stopped += 1; if (this.stopping) await new Promise((resolve) => { setTimeout(resolve, this.stopping) }); if (this.emit === onEvent) this.emit = undefined }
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
    expect(link.status).toContain('Turn a side to reconnect')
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

  const solving = async () => {
    const cube = await connected()
    await act(async () => { await cube.turn(app.currentTargetScramble()) })
    await waitFor(() => expect(app.ensureSharedCapture().snapshot.status).toBe('ready'))
    await act(async () => { await cube.turn('R U'); await cube.report() })
    await settle()
    expect(app.ensureSharedCapture().snapshot.status).toBe('solving')
    return cube
  }
  const backFor = async (cube: FakeCube, starts: number) => {
    await waitFor(() => expect(cube.starts).toBeGreaterThan(starts), { timeout: 8000 })
    await settle()
  }

  it('goes on with a solve after a gap, with or without turns nobody heard', async () => {
    const cube = await solving()
    await act(async () => { await cube.drop() })
    await back(cube)
    await settle()
    expect(app.ensureSharedCapture().snapshot).toMatchObject({ status: 'solving', solveMoves: ['R', 'U'] })

    const starts = cube.starts
    await act(async () => { await cube.drop() })
    await cube.turn("F D'")
    await backFor(cube, starts)
    await waitFor(() => expect(app.ensureSharedCapture().snapshot).toMatchObject({ status: 'solving', solveMoves: ['R', 'U', 'F', "D'"] }))
    expect(link.status).not.toMatch(/lost its connection/)
    expect(where()).toBe(patternToFacelets(cube.state))
    expect(readConnectionLog().filter((entry) => entry.what === 'dropped').map((entry) => entry.during)).toEqual(['solving', 'solving'])
  })

  it('keeps a solve that was finished while contact was lost', async () => {
    await clearDatabase()
    const cube = await connected()
    const scramble = app.currentTargetScramble()
    await act(async () => { await cube.turn(scramble) })
    await waitFor(() => expect(app.ensureSharedCapture().snapshot.status).toBe('ready'))
    const solution = scramble.split(' ').reverse().map((move) => (move.endsWith("'") ? move[0] : move.endsWith('2') ? move : `${move}'`))
    await act(async () => { await cube.turn(solution.slice(0, -2).join(' ')); await cube.report() })
    await settle()
    const { starts } = cube
    await act(async () => { await cube.drop() })
    await cube.turn(solution.slice(-2).join(' '))
    await backFor(cube, starts)
    await waitFor(async () => expect(await repositories.solves.all()).toHaveLength(1), { timeout: 8000 })
    const [solve] = await repositories.solves.all()
    expect(solve).toMatchObject({ stateVerified: true, penalty: 'none' })
    expect(solve.verificationDetail).toMatch(/missed while contact was lost/)
    await waitFor(() => expect(link.status).toMatch(/^Your cube lost its connection for a moment\. This time may be up to \d+ seconds? too long\.$/))
    expect(where()).toBe(patternToFacelets(cube.state))
  })

  const afterLong = async (cube: FakeCube, meanwhile: string) => {
    const clock = performance.now.bind(performance)
    await act(async () => { await cube.drop() })
    const later = vi.spyOn(performance, 'now').mockImplementation(() => clock() + 20_000)
    const { starts } = cube
    await cube.turn(meanwhile)
    await backFor(cube, starts - 1)
    await waitFor(() => expect(link.handle).toBeDefined(), { timeout: 8000 })
    await settle()
    later.mockRestore()
  }

  it('goes on with a solve after a long gap too, when it was not over yet', async () => {
    const cube = await solving()
    await afterLong(cube, "F D'")
    await waitFor(() => expect(app.ensureSharedCapture().snapshot).toMatchObject({ status: 'solving', solveMoves: ['R', 'U', 'F', "D'"] }))
  })

  it('keeps a solve that ended in a long gap as DNF, and starts over when it began in one', async () => {
    await clearDatabase()
    const cube = await connected()
    const scramble = app.currentTargetScramble()
    await act(async () => { await cube.turn(scramble) })
    await waitFor(() => expect(app.ensureSharedCapture().snapshot.status).toBe('ready'))
    const solution = scramble.split(' ').reverse().map((move) => (move.endsWith("'") ? move[0] : move.endsWith('2') ? move : `${move}'`))
    await act(async () => { await cube.turn(solution.slice(0, -2).join(' ')); await cube.report() })
    await settle()
    await afterLong(cube, solution.slice(-2).join(' '))
    await waitFor(async () => expect((await repositories.solves.all()).map((solve) => solve.penalty)).toEqual(['dnf']), { timeout: 8000 })
    await waitFor(() => expect(link.status).toBe(KEPT_AS_DNF))

    await act(async () => { await cube.turn(app.currentTargetScramble()); await cube.report() })
    await waitFor(() => expect(app.ensureSharedCapture().snapshot.status).toBe('ready'))
    await afterLong(cube, 'R U')
    await waitFor(() => expect(link.status).toBe(SOLVE_LOST), { timeout: 8000 })
    expect(app.ensureSharedCapture().snapshot.status).toBe('scrambling')
    expect(where()).toBe(patternToFacelets(cube.state))
  })

  it('counts any number of right scramble turns made while it was away', async () => {
    const cube = await connected()
    const scramble = app.currentTargetScramble()
    const turns = scramble.split(' ')
    await act(async () => { await cube.turn(turns.slice(0, 3).join(' ')); await cube.report() })
    await settle()
    const { starts } = cube
    await act(async () => { await cube.drop() })
    await cube.turn(turns.slice(3, 11).join(' '))
    await backFor(cube, starts)
    await waitFor(() => expect(app.ensureSharedCapture().snapshot).toMatchObject({ status: 'scrambling', matchedIndex: 11, offTrack: false }))
    expect(app.currentTargetScramble()).toBe(scramble)
  })

  it('starts the solve when its first turn was made before the cube was back', async () => {
    const cube = await connected()
    const turns = app.currentTargetScramble().split(' ')
    const next = turns.at(-1)![0] === 'R' ? 'U' : 'R'
    await act(async () => { await cube.turn(turns.slice(0, -1).join(' ')); await cube.report() })
    await settle()
    await act(async () => { await cube.drop() })
    await cube.turn(`${turns.at(-1)} ${next}`)
    await back(cube)
    await waitFor(() => expect(app.ensureSharedCapture().snapshot).toMatchObject({ status: 'solving', solveMoves: [next] }), { timeout: 8000 })
    expect(where()).toBe(patternToFacelets(cube.state))
  })

  describe('letting go by itself', () => {
    const later = (ms: number) => {
      const real = Date.now.bind(Date)
      return vi.spyOn(Date, 'now').mockImplementation(() => real() + ms)
    }
    afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers() })

    it('lets go of a cube nobody turned for five minutes, and finds it again after a turn', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
      const cube = await connected()
      later(5 * 60_000 + 1000)
      await act(async () => { vi.advanceTimersByTime(10_000) })
      await waitFor(() => expect(link.status).toBe(RESTING))
      expect(cube.stopped).toBe(1)
      expect(link.handle).toBeUndefined()
      await cube.turn('R U')
      const { starts } = cube
      await act(async () => { window.dispatchEvent(new Event('pointerdown')) })
      await backFor(cube, starts)
      await waitFor(() => expect(where()).toBe(patternToFacelets(cube.state)))
      expect(readConnectionLog().map((entry) => entry.what)).toEqual(['connected', 'rested', 'connected'])
    }, 20_000)

    it('stays when somebody touched the screen, and is let go again when the app only looked by itself', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
      const usual = { ...REST_MS }
      Object.assign(REST_MS, { first: 300, longest: 2000, proof: 400 })
      const pass = (ms: number) => act(async () => { await new Promise((resolve) => { setTimeout(resolve, ms) }) })
      const cube = await connected()
      later(5 * 60_000 + 1000)
      await act(async () => { vi.advanceTimersByTime(10_000) })
      expect(cube.stopped).toBe(1)
      await pass(500)
      expect(cube.starts).toBe(2)
      await pass(500)
      expect(cube.stopped).toBe(2)
      await act(async () => { window.dispatchEvent(new Event('pointerdown')) })
      await pass(900)
      expect(cube.starts).toBe(3)
      expect(cube.stopped).toBe(2)
      expect(link.handle).toBeDefined()
      Object.assign(REST_MS, usual)
    }, 20_000)

    it('keeps it during a solve, and when the phone app is put away it lets go at once', async () => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
      const cube = await solving()
      later(5 * 60_000 + 1000)
      await act(async () => { vi.advanceTimersByTime(10_000) })
      expect(link.handle).toBeDefined()
      await act(async () => { await app.newSharedScramble() })
      const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
      Object.assign(window, { Capacitor: {} })
      await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
      expect(cube.stopped).toBe(1)
      Reflect.deleteProperty(window, 'Capacitor')
      hidden.mockReturnValue('visible')
      const { starts } = cube
      await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
      await backFor(cube, starts)
      expect(link.handle).toBeDefined()

      cube.stopping = 300
      hidden.mockReturnValue('hidden')
      Object.assign(window, { Capacitor: {} })
      act(() => { document.dispatchEvent(new Event('visibilitychange')) })
      hidden.mockReturnValue('visible')
      act(() => { document.dispatchEvent(new Event('visibilitychange')) })
      Reflect.deleteProperty(window, 'Capacitor')
      await act(async () => { await new Promise((resolve) => { setTimeout(resolve, 1500) }) })
      expect(cube.starts).toBe(starts + 2)
    }, 20_000)
  })

  describe('four turns of D', () => {
    const turnD = (cube: FakeCube, times: number, move = 'D') => act(async () => { await cube.turn(Array(times).fill(move).join(' ')) })

    it('say that the cube is solved, wherever the app thought it was', async () => {
      const cube = await connected()
      await act(async () => { app.injectCubeEvent({ type: 'MOVE', move: 'R', face: 0, direction: 1, timestamp: 0, localTimestamp: performance.now(), cubeTimestamp: 0 } as CubeEvent) })
      await settle()
      expect(where()).not.toBe(patternToFacelets(cube.state))
      for (const move of ['D', "D'"]) {
        await turnD(cube, 4, move)
        await waitFor(() => expect(where()).toBe(patternToFacelets(cube.state)))
        await waitFor(() => expect(link.status).toBe(app.MARKED_SOLVED))
        await act(async () => { link.setStatus('Connected') })
      }
    })

    it('do nothing in a solve, and take twice as many once the scramble is under way', async () => {
      const cube = await connected()
      const turns = app.currentTargetScramble().split(' ')
      const first = turns.slice(0, 5)
      await act(async () => { await cube.turn(first.join(' ')) })
      await settle()
      const side = first.at(-1)![0] === 'D' || turns[5][0] === 'D' ? 'U' : 'D'
      await turnD(cube, 4, side)
      await settle()
      expect(where()).toBe(patternToFacelets(cube.state))
      const wrong = turns[5][0] === 'R' || first.at(-1)![0] === 'R' ? 'F' : 'R'
      await act(async () => { await cube.turn(`${wrong} D D D D ${wrong}'`) })
      await settle()
      expect(where()).toBe(patternToFacelets(cube.state))
      await act(async () => { await cube.turn(turns.slice(5).join(' ')) })
      await waitFor(() => expect(app.ensureSharedCapture().snapshot.status).toBe('ready'))
      await act(async () => { await cube.turn('R D D D D') })
      await settle()
      expect(app.ensureSharedCapture().snapshot.status).toBe('solving')
      expect(where()).toBe(patternToFacelets(cube.state))
    })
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
