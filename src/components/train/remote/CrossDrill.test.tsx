import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { puzzles } from 'cubing/puzzles'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { savedCrosses, shortestCross } from '../../../coaching/crossDrill'
import { clearDatabase, repositories } from '../../../storage/database'
import { cubeMovesFor, fakeCube, renderWithCube } from '../cases/testing'
import { CrossDrill } from './CrossDrill'
import { OUT_OF_PLAN_MS } from './crossRun'
import { GRIPS, throughGrip } from './grips'

const cubeOnScreen = () => document.querySelector('[data-testid=cube-3d]')?.getAttribute('data-setup-alg') ?? ''
const waitForCross = () => waitFor(() => expect(cubeOnScreen()).toMatch(/^z2 /), { timeout: 20_000 })
const crosses = async () => savedCrosses(await repositories.attempts.all())
const wait = (ms: number) => act(async () => { await new Promise((resolve) => { setTimeout(resolve, ms) }) })
const planned = async () => shortestCross((await puzzles['3x3x3'].kpuzzle()).defaultPattern().applyAlg(cubeOnScreen().replace(/^z2 /, '')))

describe('Cross in one go', () => {
  beforeEach(async () => clearDatabase())
  afterEach(async () => clearDatabase())

  it('goes from cross to cross by turns alone, however the cube is held, and gets longer', async () => {
    const cube = fakeCube()
    renderWithCube(<CrossDrill />, cube.source)
    const grip = GRIPS[1]
    for (const count of [0, 1, 2]) {
      await waitForCross()
      const before = cubeOnScreen()
      const held = (move: string) => `${'URFDLB'[grip.indexOf(move[0])]}${move.slice(1)}`
      expect(throughGrip(held('R'), grip)).toBe('R')
      for (const move of cubeMovesFor((await planned()).map(held))) await act(async () => cube.turn(move))
      await waitFor(async () => expect(await crosses()).toHaveLength(count + 1))
      await waitFor(() => expect(cubeOnScreen()).not.toContain(before))
      await wait(450)
    }
    expect((await crosses()).every((entry) => entry.isDone && entry.need === 4 && entry.stops === 0)).toBe(true)
    expect(screen.getByRole('status')).toHaveTextContent('In one go. Now 5 turns.')
    expect(await screen.findByRole('button', { name: /Cross.*5 turns$/ })).toBeInTheDocument()
  }, 90_000)

  it('uncovers the cube when the plan runs out, and gives the same cross again', async () => {
    const cube = fakeCube()
    renderWithCube(<CrossDrill />, cube.source)
    await waitForCross()
    const before = cubeOnScreen()
    for (const move of ['R', 'F']) await act(async () => cube.turn(move))
    await wait(OUT_OF_PLAN_MS + 200)
    expect(screen.getByLabelText('Timer')).toHaveTextContent('Missed')
    expect(screen.getByRole('status')).toHaveTextContent(/of 4 in\. Finish it/)
    for (let turn = 0; turn < 4; turn += 1) await act(async () => cube.turn("L'"))
    await waitFor(() => expect(cubeOnScreen()).toBe(before))
    expect(await crosses()).toHaveLength(1)
  }, 60_000)

  it('shows the shortest way on a tap, and then counts nothing', async () => {
    const cube = fakeCube()
    renderWithCube(<CrossDrill />, cube.source)
    await waitForCross()
    const before = cubeOnScreen()
    await userEvent.setup().click(screen.getByRole('button', { name: /Show the shortest solution/ }))
    const moves = within(screen.getByLabelText('Algorithm')).getAllByText(/./).map((move) => move.textContent!)
    expect(moves).toHaveLength(4)
    for (const move of cubeMovesFor(moves)) await act(async () => cube.turn(move))
    await waitFor(() => expect(cubeOnScreen()).not.toContain(before))
    expect(await crosses()).toHaveLength(0)
  }, 60_000)

  it('takes the turns that were picked, and forgets a cross that is deleted', async () => {
    const user = userEvent.setup()
    const cube = fakeCube()
    renderWithCube(<CrossDrill />, cube.source)
    await waitForCross()
    await user.click(screen.getByRole('button', { name: /4 turns/ }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '3' }))
    await screen.findByRole('button', { name: /3 turns/ }, { timeout: 10_000 })
    for (const move of cubeMovesFor(await planned())) await act(async () => cube.turn(move))
    await waitFor(async () => expect(await crosses()).toHaveLength(1))
    await user.click(screen.getByRole('button', { name: /3 turns/ }))
    await user.click(screen.getByRole('button', { name: /, delete$/ }))
    await user.click(screen.getByRole('button', { name: 'Delete this one' }))
    await waitFor(async () => expect(await crosses()).toHaveLength(0))
  }, 60_000)
})
