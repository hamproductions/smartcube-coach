import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { currentTargetScramble, ensureSharedCapture, resetTrackedCubeToSolved } from '../../device/CubeConnection'
import { ANALYSIS_VERSION, type SolveRecord } from '../../domain/models'
import { setInspection } from '../../storage/inspection'
import { clearDatabase, repositories } from '../../storage/database'
import { fakeCube, renderWithCube } from '../train/cases/testing'
import { SolveRoute } from './SolveRoute'
import { SolveShelf } from './SolveShelf'

const undo = (scramble: string) => scramble.split(' ').reverse().flatMap((move) => (move.endsWith('2') ? [move[0], move[0]] : [move.endsWith("'") ? move[0] : `${move}'`]))
const quarter = (scramble: string) => scramble.split(' ').flatMap((move) => (move.endsWith('2') ? [move[0], move[0]] : [move]))
const time = () => screen.getByLabelText('Timer').textContent

describe('the Solve page', () => {
  beforeEach(async () => { await clearDatabase(); await setInspection({ isOn: false, hasPenalties: false, hasSound: false }) })

  it('keeps the last time through the next scramble until it is closed, and shows only the time in a solve', async () => {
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
    await turn(undo(first))
    await waitFor(() => expect(currentTargetScramble()).not.toBe(first), { timeout: 10_000 })
    await waitFor(async () => expect(await repositories.solves.all()).toHaveLength(1))
    const solved = time()
    expect(Number(solved)).toBeGreaterThan(1)

    await turn(quarter(currentTargetScramble()).slice(0, 4))
    expect(ensureSharedCapture().snapshot.status).toBe('scrambling')
    expect(time()).toBe(solved)
    expect(screen.getByTestId('cube-3d')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close the time' }))
    expect(screen.queryByLabelText('Timer')).not.toBeInTheDocument()
    expect(screen.getByTestId('cube-3d')).toBeInTheDocument()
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
    await screen.findByText('Or turn the right side four times.', {}, { timeout: 20_000 })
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
