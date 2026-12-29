import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CubeConnectionProvider, currentTargetScramble, ensureSharedCapture, resetTrackedCubeToSolved, setSharedScramble, subscribeScramble, suspendSolveCapture, useCubeConnection } from '../../device/CubeConnection'
import { ANALYSIS_VERSION, type SolveRecord } from '../../domain/models'
import { setInspection } from '../../storage/inspection'
import { clearDatabase, repositories } from '../../storage/database'
import { fakeCube, renderWithCube } from '../train/cases/testing'
import { SolveRoute } from './SolveRoute'
import { SolveShelf } from './SolveShelf'

const undo = (scramble: string) => scramble.split(' ').reverse().flatMap((move) => (move.endsWith('2') ? [move[0], move[0]] : [move.endsWith("'") ? move[0] : `${move}'`]))
const quarter = (scramble: string) => scramble.split(' ').flatMap((move) => (move.endsWith('2') ? [move[0], move[0]] : [move]))
const cubeOnScreen = () => screen.getByTestId('cube-3d').getAttribute('data-setup-alg')
const wait = (ms: number) => act(async () => { await new Promise((resolve) => { setTimeout(resolve, ms) }) })
const time = () => screen.getByLabelText('Timer').textContent

describe('the Solve page', () => {
  beforeEach(async () => { await clearDatabase(); await setInspection({ isOn: false, hasPenalties: false, hasSound: false }) })

  it('keeps the last time through the next scramble until it is closed, and the cube in every moment', async () => {
    const user = userEvent.setup()
    const cube = fakeCube()
    renderWithCube(<SolveRoute />, cube.source)
    await waitFor(() => expect(currentTargetScramble()).not.toBe(''), { timeout: 20_000 })
    const turn = async (moves: string[]) => { for (const move of moves) await act(async () => cube.turn(move)) }
    const first = currentTargetScramble()
    await turn(quarter(first))
    await waitFor(() => expect(ensureSharedCapture().snapshot.status).toBe('ready'))
    expect(time()).toBe('0.00')
    expect(screen.queryByLabelText('Scramble')).not.toBeInTheDocument()
    expect(cubeOnScreen()).toBe(quarter(first).join(' '))
    await turn(undo(first).slice(0, 2))
    expect(cubeOnScreen()).toBe([...quarter(first), ...undo(first).slice(0, 2)].join(' '))
    await turn(undo(first).slice(2))
    await waitFor(() => expect(currentTargetScramble()).not.toBe(first), { timeout: 10_000 })
    await waitFor(async () => expect(await repositories.solves.all()).toHaveLength(1))
    const solved = time()
    expect(Number(solved)).toBeGreaterThan(1)

    await turn(quarter(currentTargetScramble()).slice(0, 4))
    expect(ensureSharedCapture().snapshot.status).toBe('scrambling')
    expect(time()).toBe(solved)
    expect(screen.getByTestId('cube-3d')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close the timer' }))
    expect(screen.queryByLabelText('Timer')).not.toBeInTheDocument()
    expect(screen.getByTestId('cube-3d')).toBeInTheDocument()
  }, 60_000)

  it('gives up a solve with Cancel or Escape, saves nothing, and lets the solver scramble on or solve the cube first', async () => {
    const user = userEvent.setup()
    const cube = fakeCube()
    renderWithCube(<SolveRoute />, cube.source)
    await waitFor(() => expect(currentTargetScramble()).not.toBe(''), { timeout: 20_000 })
    await act(async () => resetTrackedCubeToSolved())
    const turn = async (moves: string[]) => { for (const move of moves) await act(async () => cube.turn(move)) }
    const status = () => ensureSharedCapture().snapshot.status
    const first = currentTargetScramble()
    await turn(quarter(first))
    await waitFor(() => expect(status()).toBe('ready'))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(currentTargetScramble()).not.toBe(first), { timeout: 10_000 })
    expect(await screen.findByText('Scramble from here, or solve it first.')).toBeInTheDocument()

    const second = currentTargetScramble()
    await turn(quarter(second))
    await waitFor(() => expect(status()).toBe('ready'))
    await turn(['R', 'U'])
    expect(status()).toBe('solving')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(currentTargetScramble()).not.toBe(second), { timeout: 10_000 })

    await turn(["U'", "R'", ...undo(second), ...undo(first)])
    expect(screen.queryByText('Wrong turn')).not.toBeInTheDocument()
    await waitFor(() => expect(ensureSharedCapture().snapshot).toMatchObject({ status: 'scrambling', offTrack: false, isAfterCancel: false }), { timeout: 10_000 })
    expect(await repositories.solves.all()).toHaveLength(0)
  }, 60_000)

  it('after a cancel: asks for a cube that went away, goes on from a turn made before a drill, and leaves Escape to an open dialog', async () => {
    const user = userEvent.setup()
    const cube = fakeCube()
    renderWithCube(<SolveRoute />, cube.source)
    await waitFor(() => expect(currentTargetScramble()).not.toBe(''), { timeout: 20_000 })
    await act(async () => resetTrackedCubeToSolved())
    const first = currentTargetScramble()
    for (const move of quarter(first)) await act(async () => cube.turn(move))
    await waitFor(() => expect(ensureSharedCapture().snapshot.status).toBe('ready'))
    const dialog = document.body.appendChild(document.createElement('dialog'))
    dialog.setAttribute('open', '')
    await user.keyboard('{Escape}')
    expect(ensureSharedCapture().snapshot.status).toBe('ready')
    dialog.remove()
    await user.keyboard('{Escape}')
    await screen.findByText('Scramble from here, or solve it first.')

    const second = currentTargetScramble()
    await act(async () => cube.turn(second[0] === 'F' ? 'B' : 'F'))
    await act(async () => { await suspendSolveCapture(true) })
    await wait(700)
    expect(currentTargetScramble()).toBe(second)
    await act(async () => { await suspendSolveCapture(false) })
    expect(currentTargetScramble()).not.toBe(second)
    expect(ensureSharedCapture().snapshot).toMatchObject({ status: 'scrambling', offTrack: false, isAfterCancel: true })

    await act(async () => cube.leave())
    expect(await screen.findByRole('button', { name: /^Connect/ })).toBeInTheDocument()
    expect(screen.queryByText('Scramble from here, or solve it first.')).not.toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: 'Inspection off' }))
    expect(screen.getByRole('switch', { name: 'Inspection on' })).toBeChecked()
  }, 60_000)

  it('takes a chosen scramble from where the cube is, and saves the solve with the chosen one', async () => {
    const cube = fakeCube()
    renderWithCube(<SolveRoute />, cube.source)
    await waitFor(() => expect(currentTargetScramble()).not.toBe(''), { timeout: 20_000 })
    await act(async () => resetTrackedCubeToSolved())
    const turn = async (moves: string[]) => { for (const move of moves) await act(async () => cube.turn(move)) }
    await turn([currentTargetScramble()[0] === 'R' ? 'L' : 'R', 'U'])
    const chosen = "R2 U F2 D' B2 L"
    await act(async () => { await setSharedScramble(chosen) })
    expect(currentTargetScramble()).not.toBe(chosen)
    await turn(quarter(currentTargetScramble()))
    await waitFor(() => expect(ensureSharedCapture().snapshot.status).toBe('ready'))
    await turn(undo(chosen))
    await waitFor(async () => expect(await repositories.solves.all()).toMatchObject([{ scramble: chosen }]), { timeout: 10_000 })
  }, 60_000)

  it('counts a turn made while the way to a chosen scramble is worked out', async () => {
    const cube = fakeCube()
    renderWithCube(<SolveRoute />, cube.source)
    await waitFor(() => expect(currentTargetScramble()).not.toBe(''), { timeout: 20_000 })
    await act(async () => resetTrackedCubeToSolved())
    const turn = async (moves: string[]) => { for (const move of moves) await act(async () => cube.turn(move)) }
    await turn([currentTargetScramble()[0] === 'R' ? 'L' : 'R', 'U'])
    await act(async () => {
      const going = setSharedScramble("R2 U F2 D' B2 L")
      cube.turn('F')
      await going
    })
    const { scrambleMoves, offTrack } = ensureSharedCapture().snapshot
    if (scrambleMoves.length || offTrack) await turn(["F'"])
    await turn(quarter(currentTargetScramble()))
    await waitFor(() => expect(ensureSharedCapture().snapshot.status).toBe('ready'))
  }, 60_000)

  it('keeps a scramble that was chosen while the cube was away when the cube is back', async () => {
    const cube = fakeCube()
    let link: ReturnType<typeof useCubeConnection> | undefined
    const Link = () => { link = useCubeConnection(); return null }
    renderWithCube(<><Link /><SolveRoute /></>, cube.source)
    await waitFor(() => expect(currentTargetScramble()).not.toBe(''), { timeout: 20_000 })
    await act(async () => resetTrackedCubeToSolved())
    for (const move of ['R', 'U', 'F']) await act(async () => cube.turn(move))
    await act(async () => cube.leave())
    const chosen = "R2 U F2 D' B2 L"
    await act(async () => { await setSharedScramble(chosen) })
    expect(currentTargetScramble()).toBe(chosen)
    const heard = vi.fn()
    const stop = subscribeScramble(heard)
    await act(async () => { await link!.connect(cube.source) })
    await waitFor(() => expect(heard).toHaveBeenCalled(), { timeout: 15_000 })
    stop()
    expect(heard).toHaveBeenLastCalledWith(chosen)
  }, 60_000)

  it('gives up a solve timed by hand with Escape, while any other key stops and saves it', async () => {
    render(<CubeConnectionProvider><SolveRoute /></CubeConnectionProvider>)
    await waitFor(() => expect(cubeOnScreen()).not.toBe(''), { timeout: 20_000 })
    const run = async () => {
      fireEvent.keyDown(window, { key: ' ', code: 'Space' })
      await wait(700)
      fireEvent.keyUp(window, { key: ' ', code: 'Space' })
      await wait(1100)
    }
    await run()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument()
    await wait(300)
    expect(await repositories.solves.all()).toHaveLength(0)
    await run()
    fireEvent.touchStart(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'x' })
    await waitFor(async () => expect(await repositories.solves.all()).toHaveLength(1))
  }, 60_000)

  it('opens the drill for the loss of the last five by four turns of the right side, although the coach steps aside with the first one', async () => {
    window.location.hash = '#/solve'
    const names = ['Cross', 'F2L 1', 'F2L 2', 'F2L 3', 'F2L 4', 'OLL', 'PLL']
    for (const minute of [1, 2, 3, 4, 5]) {
      const moveOffsetsMs = names.flatMap((_, stage) => [0, 1, 2, 3].map((turn) => stage * 2600 + turn * 100))
      const endedAt = Date.now() - minute * 60_000
      await repositories.solves.put({ id: `s${minute}`, sessionId: 'default', puzzle: '3x3x3', scramble: 'R', scrambleGenerator: '', startedAt: endedAt - 16_000, endedAt, penalty: 'none', analysisVersion: ANALYSIS_VERSION, rawEventIds: [], source: 'cube', moves: moveOffsetsMs.map((_, index) => 'RUFL'[index % 4]), moveOffsetsMs })
      for (const [stage, name] of names.entries()) await repositories.stages.put({ id: `s${minute}-${name}`, solveId: `s${minute}`, method: 'CFOP', name, startEvent: stage * 4, firstMoveEvent: stage * 4, endEvent: stage * 4 + 3, moveCount: 4, rotationCount: 0, confidence: 1 })
    }
    const cube = fakeCube()
    renderWithCube(<SolveRoute />, cube.source)
    await waitFor(() => expect(currentTargetScramble()).not.toBe(''), { timeout: 20_000 })
    await act(async () => resetTrackedCubeToSolved())
    await waitFor(() => {
      const closed = within(screen.getByRole('region', { name: 'Coach' })).queryByRole('button', { expanded: false })
      if (closed) fireEvent.click(closed)
      expect(screen.getByText('Or turn the right side four times.')).toBeInTheDocument()
    }, { timeout: 20_000 })
    for (let turn = 0; turn < 4; turn += 1) await act(async () => cube.turn('L'))
    await waitFor(() => expect(window.location.hash).not.toBe('#/solve'), { timeout: 10_000 })
    window.location.hash = ''
  }, 60_000)

  it('counts inspection down once it is switched on, remembers it, and gives a penalty only when asked to', async () => {
    const user = userEvent.setup()
    const cube = fakeCube()
    renderWithCube(<SolveRoute />, cube.source)
    await waitFor(() => expect(currentTargetScramble()).not.toBe(''), { timeout: 20_000 })
    await act(async () => resetTrackedCubeToSolved())
    await user.click(await screen.findByRole('switch', { name: 'Inspection off' }))
    expect(screen.getByRole('switch', { name: 'Inspection on' })).toBeChecked()
    await waitFor(async () => expect((await repositories.settings.get('preferences'))?.value).toMatchObject({ wcaInspection: true }))
    for (const move of quarter(currentTargetScramble())) await act(async () => cube.turn(move))
    await waitFor(() => expect(time()).toMatch(/^1[45]$/))
    const capture = ensureSharedCapture()
    expect(capture.countsInspection()).toBe(false)
    await act(async () => setInspection({ hasPenalties: true }))
    expect(capture.countsInspection()).toBe(true)
    cleanup()
  }, 60_000)

  it('lists the kind being solved, and what a choice asks for, with averages that follow', async () => {
    const user = userEvent.setup()
    const solve = (id: number, seconds: number, sessionId: string): SolveRecord => ({ id: `s${id}`, sessionId, puzzle: '3x3x3', scramble: '', scrambleGenerator: '', startedAt: Date.now() - id * 60_000 - seconds * 1000, endedAt: Date.now() - id * 60_000, penalty: 'none', analysisVersion: 1, rawEventIds: [], moves: [], source: 'cube' } as unknown as SolveRecord)
    const solves = [solve(1, 14, 'default'), solve(2, 18, 'default'), solve(3, 30, 'one-handed')]
    render(<SolveShelf solves={solves} kind="default" insights={[]} picker={null} onOpen={() => undefined} onClose={() => undefined} />)
    expect(screen.getByText('2 solves, normal')).toBeInTheDocument()
    const show = within(screen.getByRole('group', { name: 'Show' }))
    await user.click(show.getByRole('button', { name: 'One-handed' }))
    expect(screen.getByText('1 solve, one-handed')).toBeInTheDocument()
    expect(within(screen.getByRole('table', { name: 'Averages' })).getByRole('row', { name: 'single 30.00 30.00' })).toBeInTheDocument()
    await user.click(show.getByRole('button', { name: 'One-handed' }))
    await user.click(show.getByRole('button', { name: 'Under 15' }))
    expect(screen.getByText('1 solve, normal, under 15')).toBeInTheDocument()
    await user.click(show.getByRole('button', { name: 'All' }))
    expect(screen.getByText('2 solves, normal')).toBeInTheDocument()
  })
})
