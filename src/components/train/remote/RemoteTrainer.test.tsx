import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { setPlanHandoff } from '../../../coaching/handoff'
import { clearDatabase, repositories } from '../../../storage/database'
import { cubeMovesFor, fakeCube, renderWithCube } from '../cases/testing'
import { faceTurns } from '../cases/caseState'
import { CHOICE_KEY, FIRST_CHOICE } from './choice'
import { RemoteTrainer } from './RemoteTrainer'

const only = (...picked: string[]) => repositories.settings.put({ key: CHOICE_KEY, value: { ...FIRST_CHOICE, picked: { PLL: picked }, order: 'slow' } })
const attempts = () => repositories.attempts.all()

describe('Train', () => {
  beforeEach(async () => clearDatabase())
  afterEach(async () => clearDatabase())

  it('has a case on the screen at once and shows neither its name nor its algorithm', async () => {
    await only('pll-t')
    renderWithCube(<RemoteTrainer />)
    await waitFor(() => expect(document.querySelector('[data-testid=cube-3d]')?.getAttribute('data-setup-alg')).toMatch(/^z2 /), { timeout: 20_000 })
    expect(screen.queryByText(/T perm/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Algorithm')).not.toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Algorithm' }))
    expect(screen.getByLabelText('Algorithm')).toBeInTheDocument()
  }, 60_000)

  it('goes on by turns alone, from a cube that is anywhere, and saves what was done', async () => {
    await only('pll-t', 'pll-y')
    const cube = fakeCube()
    renderWithCube(<RemoteTrainer />, cube.source)
    await waitFor(() => expect(document.querySelector('[data-testid=cube-3d]')).toBeInTheDocument(), { timeout: 20_000 })
    await screen.findByText(/Any side 4 times/)

    const turn = async (moves: string[]) => { for (const move of moves) await act(async () => cube.turn(move)) }
    const pause = () => act(async () => { await new Promise((resolve) => { setTimeout(resolve, 450) }) })
    await turn(['R', 'U', 'F', 'F', 'B'])
    await turn(["L'", "L'", "L'", "L'"])
    await pause()
    await waitFor(async () => expect(await attempts()).toHaveLength(1))
    expect((await attempts())[0].outcome).toBe('incorrect')

    for (const count of [2, 3]) {
      const shown = document.querySelector('[data-testid=cube-3d]')!.getAttribute('data-setup-alg')
      const record = (await repositories.algorithms.all()).find((entry) => ['pll-t', 'pll-y'].includes(entry.id) && shown === `z2 ${entry.setup}`)!
      await turn(cubeMovesFor(faceTurns(record.algorithm)))
      await waitFor(async () => expect(await attempts()).toHaveLength(count))
      await pause()
    }
    const solved = (await attempts()).filter((attempt) => attempt.outcome === 'success')
    expect(solved).toHaveLength(2)
    expect(new Set(solved.map((attempt) => attempt.caseId)).size).toBe(2)
    expect(solved.every((attempt) => attempt.input === 'smart-cube' && attempt.recognitionMs! > 0)).toBe(true)
    expect(screen.getByText('Last')).toBeInTheDocument()
  }, 60_000)

  it('is timed by hand without a cube', async () => {
    await only('pll-t')
    const user = userEvent.setup()
    renderWithCube(<RemoteTrainer />)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Start the clock' })).toBeEnabled(), { timeout: 20_000 })
    await user.click(screen.getByRole('button', { name: 'Start the clock' }))
    await user.click(screen.getByRole('button', { name: 'Stop the clock' }))
    await waitFor(async () => expect((await attempts()).map((attempt) => [attempt.outcome, attempt.input])).toEqual([['success', 'keyboard']]))
  }, 60_000)

  it('practises exactly the cases picked by picture', async () => {
    const user = userEvent.setup()
    renderWithCube(<RemoteTrainer />)
    await user.click(await screen.findByRole('button', { name: /^PLL all 21/ }, { timeout: 20_000 }))
    await user.click(screen.getByRole('button', { name: /^Aa perm,/ }))
    await user.click(screen.getByRole('button', { name: /^T perm,/ }))
    await user.click(screen.getByRole('button', { name: 'Go, 2 cases' }))
    expect(screen.getByRole('button', { name: /^PLL 2 picked/ })).toBeInTheDocument()
    await waitFor(async () => expect((await repositories.settings.get(CHOICE_KEY))?.value).toMatchObject({ picked: { PLL: ['pll-aa', 'pll-t'] } }))
  }, 60_000)

  it('says so when nothing is left under a filter, and keeps a case that was just learned', async () => {
    await repositories.settings.put({ key: CHOICE_KEY, value: { set: 'PLL', subset: 'All', learning: 'Learned', mode: 'Drill', chosen: true } })
    const user = userEvent.setup()
    const { unmount } = renderWithCube(<RemoteTrainer />)
    expect(await screen.findByText('No learned cases in PLL.', {}, { timeout: 20_000 })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Practise all of them' }))
    await waitFor(() => expect(document.querySelector('[data-testid=cube-3d]')).toBeInTheDocument())
    unmount()

    const [last, ...rest] = (await repositories.algorithms.all()).filter((record) => record.set === 'PLL' && !record.id.startsWith('cubedex-'))
    await Promise.all(rest.map((record) => repositories.algorithms.put({ ...record, mastery: 1 })))
    await repositories.settings.put({ key: CHOICE_KEY, value: { ...FIRST_CHOICE, learning: 'Unlearned' } })
    renderWithCube(<RemoteTrainer />)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Start the clock' })).toBeEnabled(), { timeout: 20_000 })
    for (const press of ['Start the clock', 'Stop the clock', 'Start the clock', 'Stop the clock']) await user.click(screen.getByRole('button', { name: press }))
    await waitFor(async () => expect((await repositories.algorithms.get(last.id))?.mastery).toBeCloseTo(0.36))
    expect(document.querySelector('[data-testid=cube-3d]')).toBeInTheDocument()
  }, 60_000)

  it('opens the wanted set, and shows a drill that was handed over as the cases picked', async () => {
    const user = userEvent.setup()
    setPlanHandoff({ trainer: 'cases', caseIds: ['oll-21', 'oll-22', 'oll-27'] })
    renderWithCube(<RemoteTrainer wanted="OLL" />)
    await user.click(await screen.findByRole('button', { name: /^OLL 3 picked/ }, { timeout: 20_000 }))
    expect(screen.getByRole('button', { name: 'Go, 3 cases' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    await user.click(screen.getByRole('button', { name: 'Go, all 57 cases' }))
    expect(screen.getByRole('button', { name: /^OLL all 57/ })).toHaveFocus()
  }, 60_000)
})
