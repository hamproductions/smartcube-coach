import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { setPlanHandoff } from '../../../coaching/handoff'
import { clearDatabase, repositories } from '../../../storage/database'
import { cubeMovesFor, fakeCube, renderWithCube, seededAttempt } from '../cases/testing'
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
    await userEvent.setup().click(screen.getByRole('button', { name: 'Show algorithm' }))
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
    expect(screen.getAllByText('Last')[0]).toBeInTheDocument()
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
    await user.click(await screen.findByRole('button', { name: /^Aa perm,/ }))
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

  it('shows what was saved before, and forgets a result that is deleted', async () => {
    const seeded = [['pll-t', 1_500], ['pll-y', 3_000], ['pll-t', 1_200], ['pll-t', 1_300], ['pll-y', 2_500]] as const
    for (const [index, [id, ms]] of seeded.entries()) await repositories.attempts.put({ ...seededAttempt(id, ms, 1_000 * index), executionMs: ms, recognitionMs: 800, recordedAt: 1_000 * index })
    const user = userEvent.setup()
    renderWithCube(<RemoteTrainer />)
    const shelf = await screen.findByRole('complementary', { name: 'Results' }, { timeout: 20_000 })
    await waitFor(() => expect(within(shelf).getByText('5 of 5 solved')).toBeInTheDocument())
    expect(within(shelf).getByRole('row', { name: /^Average of 5 1\.77 1\.77/ })).toBeInTheDocument()
    expect(within(shelf).getByRole('row', { name: /^Time 2\.50 1\.20/ })).toBeInTheDocument()
    await user.click(within(shelf).getByRole('button', { name: '2.50, delete' }))
    await user.click(within(shelf).getByRole('button', { name: 'Delete this result' }))
    await waitFor(async () => expect(await attempts()).toHaveLength(4))
    expect(within(shelf).getByText('4 of 4 solved')).toBeInTheDocument()
    await user.click(within(shelf).getByRole('button', { name: 'Slowest cases' }))
    expect(within(shelf).getAllByRole('listitem')[0]).toHaveTextContent('Y perm')
    await user.click(within(shelf).getByRole('button', { name: 'Practise Y perm' }))
    expect(screen.getByRole('button', { name: /^PLL 1 picked/ })).toBeInTheDocument()
  }, 60_000)

  it('runs all picked cases once against one clock and keeps the run', async () => {
    await only('pll-t', 'pll-y', 'pll-ja')
    const user = userEvent.setup()
    renderWithCube(<RemoteTrainer />)
    await user.click(await screen.findByRole('button', { name: 'Time attack' }, { timeout: 20_000 }))
    await screen.findByText(/^3 cases against one clock/)
    await user.click(screen.getByRole('button', { name: 'Start the clock' }))
    expect(screen.getByText('Case 1 of 3')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Stop the clock' }))
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    await user.click(screen.getByRole('button', { name: 'Stop the clock' }))
    expect(screen.getByRole('list', { name: 'Cases of this run, longest first' }).children).toHaveLength(3)
    await waitFor(async () => expect((await attempts()).map((attempt) => attempt.family)).toEqual(['time-attack', 'time-attack', 'time-attack']))
    const shelf = screen.getByRole('complementary', { name: 'Results' })
    expect(within(within(shelf).getByRole('region', { name: 'Time attacks' })).getByText('2 of 3')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Start the clock' }))
    expect(screen.getByText(/^3 cases against one clock/)).toBeInTheDocument()
  }, 60_000)

  it('asks for the name from two sides, and remembers the way that was chosen', async () => {
    const user = userEvent.setup()
    const { unmount } = renderWithCube(<RemoteTrainer />)
    await user.click(await screen.findByRole('button', { name: 'Name it' }, { timeout: 20_000 }))
    expect(await screen.findByRole('heading', { name: 'Which case is this?' })).toBeInTheDocument()
    for (const side of ['Front', 'Right']) expect(within(await screen.findByRole('group', { name: `${side} stickers` }, { timeout: 15_000 })).getAllByRole('img')).toHaveLength(3)
    await user.keyboard('1')
    await screen.findByLabelText('Verdict')
    await waitFor(async () => expect((await attempts())[0]).toMatchObject({ family: 'recognition', protocol: 'multiple-choice' }))
    unmount()
    renderWithCube(<RemoteTrainer />)
    expect(await screen.findByRole('heading', { name: 'Which case is this?' }, { timeout: 20_000 })).toBeInTheDocument()
  }, 60_000)

  it('turns a whole time attack with the cube, and the next one starts with a turn', async () => {
    await repositories.settings.put({ key: CHOICE_KEY, value: { ...FIRST_CHOICE, way: 'run', picked: { PLL: ['pll-t', 'pll-y'] } } })
    const cube = fakeCube()
    renderWithCube(<RemoteTrainer />, cube.source)
    await screen.findByText(/^2 cases against one clock/, {}, { timeout: 20_000 })
    await screen.findByText(/Any side 4 times: skip/)
    const pause = (ms: number) => act(async () => { await new Promise((resolve) => { setTimeout(resolve, ms) }) })
    for (const count of [1, 2]) {
      const shown = document.querySelector('[data-testid=cube-3d]')!.getAttribute('data-setup-alg')
      const record = (await repositories.algorithms.all()).find((entry) => shown === `z2 ${entry.setup}`)!
      for (const move of cubeMovesFor(faceTurns(record.algorithm))) await act(async () => cube.turn(move))
      await waitFor(async () => expect(await attempts()).toHaveLength(count))
      await pause(450)
    }
    expect(screen.getByText('Any turn starts the next one.')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Time attacks' })).getByText('2 of 2')).toBeInTheDocument()
    await pause(1_100)
    await act(async () => cube.turn('U'))
    expect(await screen.findByText(/^2 cases against one clock/)).toBeInTheDocument()
  }, 60_000)

  const withHand = async (way: string, ...picked: string[]) => {
    await repositories.settings.put({ key: CHOICE_KEY, value: { ...FIRST_CHOICE, way, picked: { PLL: picked } } })
    const user = userEvent.setup()
    renderWithCube(<RemoteTrainer />)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Start the clock' })).toBeEnabled(), { timeout: 20_000 })
    return { user, press: async (name: string) => user.click(screen.getByRole('button', { name })), shelf: () => screen.getByRole('complementary', { name: 'Results' }), clock: () => screen.getByRole('button', { name: 'Start the clock' }).textContent }
  }
  const wait = (ms: number) => act(async () => { await new Promise((resolve) => { setTimeout(resolve, ms) }) })
  const runsOn = (shelf: HTMLElement) => within(within(shelf).getByRole('region', { name: 'Time attacks' })).getAllByRole('listitem').map((item) => item.textContent)

  it('counts what was learned in Name it when it goes on in Drill', async () => {
    const { user, press } = await withHand('drill', 'pll-t')
    await press('Start the clock')
    await press('Stop the clock')
    await waitFor(async () => expect((await repositories.algorithms.get('pll-t'))?.mastery).toBeCloseTo(0.18))
    await press('Name it')
    await screen.findByRole('group', { name: 'Front stickers' }, { timeout: 15_000 })
    await user.click(screen.getByRole('button', { name: /T perm/ }))
    await waitFor(async () => expect((await repositories.algorithms.get('pll-t'))?.mastery).toBeGreaterThan(0.25))
    const before = (await repositories.algorithms.get('pll-t'))!.mastery
    await press('Drill')
    await press('Start the clock')
    await press('Stop the clock')
    await waitFor(async () => expect((await repositories.algorithms.get('pll-t'))?.mastery).toBeCloseTo(before + 0.18))
  }, 60_000)

  it('saves the time attack the clock showed, through "again" on the first case, and outlives its cases', async () => {
    const { press, shelf, clock } = await withHand('run', 'pll-t', 'pll-y')
    await press('Start the clock')
    await wait(500)
    await press('Again')
    await press('Stop the clock')
    await press('Stop the clock')
    const shown = clock()!
    expect(Number(shown)).toBeGreaterThan(0.5)
    await waitFor(() => expect(runsOn(shelf())[0]).toMatch(new RegExp(`^${shown.replace('.', '\\.')}2 of 2`)))
    expect((await attempts()).map((attempt) => attempt.recognitionMs)).toEqual([undefined, undefined])
    for (let left = 1; left >= 1; left -= 1) {
      await userEvent.setup().click(within(shelf()).getAllByRole('button', { name: /, delete$/ })[0])
      await userEvent.setup().click(within(shelf()).getByRole('button', { name: 'Delete this result' }))
      await waitFor(async () => expect(await attempts()).toHaveLength(left))
      expect(runsOn(shelf())[0]).toMatch(/2 of 2/)
    }
  }, 60_000)

  it('goes on with a time attack after the results were looked at, and has no case when none is left', async () => {
    const { user, press } = await withHand('run', 'pll-t', 'pll-y', 'pll-ja')
    await press('Start the clock')
    await press('Stop the clock')
    expect(screen.getByText('Case 2 of 3')).toBeInTheDocument()
    await press('Results')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.getByText('Case 2 of 3')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^PLL 3 picked/ }))
    await user.click(await screen.findByRole('button', { name: 'Filter' }))
    await user.click(screen.getByRole('button', { name: 'Learned' }))
    await user.keyboard('{Escape}')
    expect(await screen.findByText('No learned cases in PLL.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start the clock' })).toBeDisabled()
    await press('Next')
    expect(await attempts()).toHaveLength(1)
  }, 60_000)

  it('says "Your best" until the next result, and does not measure it against a deleted one', async () => {
    await repositories.attempts.put({ ...seededAttempt('pll-t', 90_000, 0), executionMs: 90_000, recordedAt: 1 })
    const { user, press, shelf } = await withHand('drill', 'pll-t')
    await press('Start the clock')
    await press('Stop the clock')
    await waitFor(async () => expect(await attempts()).toHaveLength(2))
    await wait(100)
    expect(screen.getByText('Your best')).toBeInTheDocument()
    await user.click(within(shelf()).getAllByRole('button', { name: /, delete$/ })[0])
    await user.click(within(shelf()).getByRole('button', { name: 'Delete this result' }))
    await waitFor(async () => expect(await attempts()).toHaveLength(1))
    await press('Start the clock')
    await wait(300)
    await press('Stop the clock')
    expect(await screen.findByText('Your best')).toBeInTheDocument()
  }, 60_000)

  it('opens the results in a browser that knows no dialogs', async () => {
    const known = globalThis.HTMLDialogElement
    Reflect.deleteProperty(globalThis, 'HTMLDialogElement')
    try {
      const { press } = await withHand('drill', 'pll-t')
      await press('Results')
      expect(screen.getAllByText(/^Nothing done in PLL yet/)).toHaveLength(2)
    } finally {
      globalThis.HTMLDialogElement = known
    }
  }, 60_000)
})
