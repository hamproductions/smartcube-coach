import { act, cleanup, render, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { KPattern } from 'cubing/kpuzzle'
import { patternToFacelets, solvedPattern } from '../domain/cubedex/cubeUtils'
import type { CubeEvent, CubeInputHandle, CubeInputSource } from './inputSource'
import * as app from './CubeConnection'

const known = vi.hoisted(() => ({ source: undefined as unknown }))
vi.mock('./sources', () => ({ lastCubeSource: async () => known.source }))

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
  starts = 0
  private emit?: (event: CubeEvent) => void | Promise<void>
  readonly source: CubeInputSource = {
    id: 'bluetooth', label: 'Fake',
    start: async (onEvent) => {
      this.starts += 1
      if (this.asleep) throw new Error('out of reach')
      this.emit = onEvent
      const handle: CubeInputHandle = {
        name: 'GANi4_0001', protocol: 'fake', mac: '', capabilities: { facelets: true }, provenance: 'cube', resume: this.source,
        requestState: async () => { await this.report() },
        stop: async () => { this.emit = undefined }
      }
      return handle
    }
  }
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
    expect(where()).toBe(patternToFacelets(cube.state))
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
    await waitFor(() => { expect(cube.starts).toBeGreaterThan(starts); expect(link.status).toBe(app.SOLVE_LOST) }, { timeout: 8000 })
    expect(app.ensureSharedCapture().snapshot.status).toBe('scrambling')
    expect(where()).toBe(patternToFacelets(cube.state))
  })

  it('stays away after the solver disconnected it', async () => {
    const cube = await connected()
    await act(async () => { await link.disconnect() })
    await act(async () => { await cube.drop() })
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 900)) })
    expect(cube.starts).toBe(1)
    expect(link.handle).toBeUndefined()
  })

  it('connects the last cube when the app opens, and picks up where it stands', async () => {
    const cube = await connected()
    await act(async () => { await cube.turn('R D'); await cube.report() })
    await settle()
    await act(async () => { await cube.drop(); await link.disconnect() })
    await cube.turn("L2 F'")
    await openApp(cube.source)
    await back(cube)
    await waitFor(() => expect(where()).toBe(patternToFacelets(cube.state)), { timeout: 8000 })
  })
})
