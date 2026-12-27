import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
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
})
