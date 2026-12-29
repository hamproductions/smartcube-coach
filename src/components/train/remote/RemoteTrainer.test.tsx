import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { setPlanHandoff } from '../../../coaching/handoff'
import { announceSolveUpdated } from '../../../device/recordCapture'
import { clearDatabase, repositories } from '../../../storage/database'
import { cubeMovesFor, fakeCube, renderWithCube, seededAttempt } from '../cases/testing'
import { faceTurns } from '../cases/caseState'
import { CHOICE_KEY, FIRST_CHOICE } from './choice'
import { OUT_OF_PLAN_MS } from './crossRun'
import { RemoteTrainer } from './RemoteTrainer'

const only = (...picked: string[]) => repositories.settings.put({ key: CHOICE_KEY, value: { ...FIRST_CHOICE, picked: { PLL: picked }, order: 'slow' } })
/** Set and way, under the clock. */
const LINE = /^(OLL|PLL|F2L)(, \d+ picked)?\s+·/
const attempts = () => repositories.attempts.all()

const openShelf = async (user: ReturnType<typeof userEvent.setup>) => {
  await waitFor(() => expect(screen.getByRole('button', { name: LINE })).toBeEnabled(), { timeout: 20_000 })
  await user.click(screen.getByRole('button', { name: LINE }))
  return screen.getByRole('dialog', { name: 'Practice' })
}
const closeShelf = (user: ReturnType<typeof userEvent.setup>) => user.click(within(screen.getByRole('dialog', { name: 'Practice' })).getByRole('button', { name: 'Close' }))
const pickWay = async (user: ReturnType<typeof userEvent.setup>, way: string) => user.click(within(await openShelf(user)).getByRole('button', { name: way }))
const openCases = async (user: ReturnType<typeof userEvent.setup>) => user.click(within(await openShelf(user)).getByRole('button', { name: /Choose cases/ }))

const casesOpen = () => screen.getByRole('dialog', { name: 'Cases to practise' })
const openMine = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: /^(Costs you most|PLL).*·/ }))
  await user.click(within(screen.getByRole('dialog', { name: 'Practice' })).getByRole('button', { name: /Choose cases/ }))
}

describe('Train', () => {
  beforeEach(async () => clearDatabase())
  afterEach(async () => clearDatabase())

  it('has a case on the screen at once and shows neither its name nor its algorithm', async () => {
    await only('pll-t')
    renderWithCube(<RemoteTrainer />)
    await waitFor(() => expect(document.querySelector('[data-testid=cube-3d]')?.getAttribute('data-setup-alg')).toMatch(/^z2 /), { timeout: 20_000 })
    expect(screen.queryByText(/T perm/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Algorithm')).not.toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: /Show its algorithm/ }))
    expect(screen.getByLabelText('Algorithm')).toBeInTheDocument()
  }, 60_000)

  it('goes on by turns alone, from a cube that is anywhere, and saves what was done', async () => {
    await only('pll-t', 'pll-y')
    const cube = fakeCube()
    renderWithCube(<RemoteTrainer />, cube.source)
    await waitFor(() => expect(document.querySelector('[data-testid=cube-3d]')).toBeInTheDocument(), { timeout: 20_000 })
    await screen.findByText(/Turn any side four times/)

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
    expect(screen.getByLabelText('Timer')).toHaveTextContent(/\d\.\d\d/)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Dismiss the time' }))
    expect(screen.getByLabelText('Timer')).toHaveTextContent('0.00')
  }, 60_000)

  it('covers a case from the first turn, shows it when the plan runs out, and counts the look', async () => {
    await repositories.settings.put({ key: CHOICE_KEY, value: { ...FIRST_CHOICE, picked: { PLL: ['pll-t', 'pll-y'] }, order: 'slow', way: 'covered' } })
    const cube = fakeCube()
    renderWithCube(<RemoteTrainer />, cube.source)
    const onScreen = () => document.querySelector('[data-testid=cube-3d]')?.getAttribute('data-setup-alg') ?? ''
    const turn = async (moves: string[]) => { for (const move of moves) await act(async () => cube.turn(move)) }
    const wait = (ms: number) => act(async () => { await new Promise((resolve) => { setTimeout(resolve, ms) }) })
    await waitFor(() => expect(onScreen()).toMatch(/^z2 /), { timeout: 20_000 })
    expect(screen.getByText(/Your first turn hides it/)).toBeInTheDocument()
    const records = await repositories.algorithms.all()
    const algorithms = new Map(records.map((record) => [record.id, record.algorithm]))

    const before = onScreen()
    await turn(['R', 'F'])
    await wait(OUT_OF_PLAN_MS + 200)
    expect(await screen.findByText(/You have reached the end of your plan/)).toBeInTheDocument()
    await turn(["L'", "L'", "L'", "L'"])
    await waitFor(() => expect(onScreen()).toBe(before))
    expect(screen.queryByLabelText('Algorithm')).not.toBeInTheDocument()
    await wait(450)

    const tops = { '': [], U: ["U'"], U2: ['U', 'U'], "U'": ['U'] }
    const [id, top] = ['pll-t', 'pll-y'].flatMap((entry) => (Object.keys(tops) as Array<keyof typeof tops>).map((turned) => [entry, turned] as const))
      .find(([entry, turned]) => before === ['z2', records.find((record) => record.id === entry)!.setup, turned].filter(Boolean).join(' '))!
    await turn(cubeMovesFor([...tops[top], ...faceTurns(algorithms.get(id)!)]))
    await waitFor(async () => expect(await attempts()).toHaveLength(2))
    expect((await attempts()).map((attempt) => attempt.outcome).sort()).toEqual(['incorrect', 'success'])
    expect(screen.getByText(/^Look \d+\.\d\d, turn \d+\.\d\d$/)).toBeInTheDocument()
    expect((await repositories.algorithms.get(id))?.algorithm).toBe(algorithms.get(id))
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
    await openCases(user)
    await user.click(await screen.findByRole('button', { name: /^Aa perm,/ }))
    await user.click(screen.getByRole('button', { name: /^T perm,/ }))
    await user.click(screen.getByRole('button', { name: 'Practise 2 cases' }))
    expect(screen.getByRole('button', { name: /^PLL, 2 picked/ })).toBeInTheDocument()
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
    await screen.findByRole('button', { name: /^OLL, 3 picked/ }, { timeout: 20_000 })
    await openCases(user)
    expect(screen.getByRole('button', { name: 'Practise 3 cases' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    await user.click(screen.getByRole('button', { name: 'Practise all 57 cases' }))
    expect(screen.getByRole('button', { name: /^OLL\s+·/ })).toHaveFocus()
  }, 60_000)

  it('shows what was saved before, and forgets a result that is deleted', async () => {
    const seeded = [['pll-t', 1_500], ['pll-y', 3_000], ['pll-t', 1_200], ['pll-t', 1_300], ['pll-y', 2_500]] as const
    for (const [index, [id, ms]] of seeded.entries()) await repositories.attempts.put({ ...seededAttempt(id, ms, 1_000 * index), executionMs: ms, recognitionMs: 800, recordedAt: 1_000 * index })
    const user = userEvent.setup()
    renderWithCube(<RemoteTrainer />)
    const shelf = await openShelf(user)
    await waitFor(() => expect(within(shelf).getByText('5 of 5 solved')).toBeInTheDocument())
    expect(within(shelf).getByRole('row', { name: /^Average of 5 1\.77 1\.77/ })).toBeInTheDocument()
    expect(within(shelf).getByRole('row', { name: /^Time 2\.50 1\.20/ })).toBeInTheDocument()
    await user.click(within(shelf).getByRole('button', { name: '2.50, delete' }))
    await user.click(within(shelf).getByRole('button', { name: 'Delete this result' }))
    await waitFor(async () => expect(await attempts()).toHaveLength(4))
    expect(within(shelf).getByText('4 of 4 solved')).toBeInTheDocument()

    await user.click(within(shelf).getAllByRole('button', { name: 'Only T perm' })[0])
    expect(within(shelf).getByText('3 PLL cases, T perm')).toBeInTheDocument()
    expect(within(shelf).getByRole('row', { name: /^Time 1\.30 1\.20/ })).toBeInTheDocument()
    await user.click(within(shelf).getByRole('button', { name: 'All' }))
    await user.click(within(shelf).getByRole('button', { name: 'Missed' }))
    expect(within(shelf).getByText('0 PLL cases, missed')).toBeInTheDocument()
    await user.click(within(shelf).getByRole('button', { name: 'Missed' }))
    expect(within(shelf).getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(within(shelf).getByRole('button', { name: 'Slowest' }))
    expect(within(within(shelf).getByRole('list', { name: 'Slowest cases' })).getAllByRole('listitem')[0]).toHaveTextContent('Y perm')
    await user.click(within(shelf).getByRole('button', { name: 'Practise Y perm' }))
    expect(screen.getByRole('button', { name: /^PLL, 1 picked/ })).toBeInTheDocument()
  }, 60_000)

  it('runs all picked cases once against one clock and keeps the run', async () => {
    await only('pll-t', 'pll-y', 'pll-ja')
    const user = userEvent.setup()
    renderWithCube(<RemoteTrainer />)
    await pickWay(user, 'Time attack')
    await user.click(screen.getByRole('button', { name: 'Start the clock' }))
    expect(screen.getByRole('button', { name: /1 of 3$/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Stop the clock' }))
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    await user.click(screen.getByRole('button', { name: 'Stop the clock' }))
    expect(screen.getByRole('list', { name: 'Cases in this run, slowest first' }).children).toHaveLength(3)
    await waitFor(async () => expect((await attempts()).map((attempt) => attempt.family)).toEqual(['time-attack', 'time-attack', 'time-attack']))
    const shelf = await openShelf(user)
    expect(within(within(shelf).getByRole('region', { name: 'Time attacks' })).getByText('2 of 3')).toBeInTheDocument()
    await closeShelf(user)
    await user.click(screen.getByRole('button', { name: 'Start the clock' }))
    expect(screen.queryByRole('list', { name: 'Cases in this run, slowest first' })).not.toBeInTheDocument()
  }, 60_000)

  it('asks for the name from two sides, and remembers the way that was chosen', async () => {
    const user = userEvent.setup()
    const { unmount } = renderWithCube(<RemoteTrainer />)
    await pickWay(user, 'Name it')
    expect(await screen.findByRole('heading', { name: 'Which case is this?' })).toBeInTheDocument()
    for (const side of ['Front', 'Right']) expect(within(await screen.findByRole('group', { name: `${side} stickers` }, { timeout: 15_000 })).getAllByRole('img')).toHaveLength(3)
    await user.keyboard('1')
    await screen.findByLabelText('Result')
    await waitFor(async () => expect((await attempts())[0]).toMatchObject({ family: 'recognition', protocol: 'multiple-choice' }))
    unmount()
    renderWithCube(<RemoteTrainer />)
    expect(await screen.findByRole('heading', { name: 'Which case is this?' }, { timeout: 20_000 })).toBeInTheDocument()
  }, 60_000)

  it('turns a whole time attack with the cube, and the next one starts with a turn', async () => {
    await repositories.settings.put({ key: CHOICE_KEY, value: { ...FIRST_CHOICE, way: 'run', picked: { PLL: ['pll-t', 'pll-y'] } } })
    const cube = fakeCube()
    renderWithCube(<RemoteTrainer />, cube.source)
    await screen.findByText(/Turn any side four times/, {}, { timeout: 20_000 })
    await waitFor(() => expect(document.querySelector('[data-testid=cube-3d]')).toBeInTheDocument(), { timeout: 20_000 })
    const pause = (ms: number) => act(async () => { await new Promise((resolve) => { setTimeout(resolve, ms) }) })
    for (const count of [1, 2]) {
      const shown = document.querySelector('[data-testid=cube-3d]')!.getAttribute('data-setup-alg')
      const record = (await repositories.algorithms.all()).find((entry) => shown === `z2 ${entry.setup}`)!
      for (const move of cubeMovesFor(faceTurns(record.algorithm))) await act(async () => cube.turn(move))
      await waitFor(async () => expect(await attempts()).toHaveLength(count))
      await pause(450)
    }
    expect(screen.getByText(/Any turn starts the next one\.$/)).toBeInTheDocument()
    await pause(1_100)
    await act(async () => cube.turn('U'))
    await waitFor(() => expect(screen.queryByText(/Any turn starts the next one/)).not.toBeInTheDocument())
  }, 60_000)

  const withHand = async (way: string, ...picked: string[]) => {
    await repositories.settings.put({ key: CHOICE_KEY, value: { ...FIRST_CHOICE, way, picked: { PLL: picked } } })
    const user = userEvent.setup()
    renderWithCube(<RemoteTrainer />)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Start the clock' })).toBeEnabled(), { timeout: 20_000 })
    return { user, press: async (name: string) => user.click(screen.getByRole('button', { name })), shelf: () => openShelf(user), clock: () => screen.getByRole('button', { name: 'Start the clock' }).textContent }
  }
  const wait = (ms: number) => act(async () => { await new Promise((resolve) => { setTimeout(resolve, ms) }) })
  const runsOn = (shelf: HTMLElement) => within(within(shelf).getByRole('region', { name: 'Time attacks' })).getAllByRole('listitem').map((item) => item.textContent)

  it('counts what was learned in Name it when it goes on in Drill', async () => {
    const { user, press } = await withHand('drill', 'pll-t')
    await press('Start the clock')
    await press('Stop the clock')
    await waitFor(async () => expect((await repositories.algorithms.get('pll-t'))?.mastery).toBeCloseTo(0.18))
    await pickWay(user, 'Name it')
    await screen.findByRole('group', { name: 'Front stickers' }, { timeout: 15_000 })
    await user.click(screen.getByRole('button', { name: /T perm/ }))
    await waitFor(async () => expect((await repositories.algorithms.get('pll-t'))?.mastery).toBeGreaterThan(0.25))
    const before = (await repositories.algorithms.get('pll-t'))!.mastery
    await pickWay(user, 'Drill')
    await press('Start the clock')
    await press('Stop the clock')
    await waitFor(async () => expect((await repositories.algorithms.get('pll-t'))?.mastery).toBeCloseTo(before + 0.18))
  }, 60_000)

  it('saves the time attack the clock showed, through "again" on the first case, and outlives its cases', async () => {
    const { user, press, shelf, clock } = await withHand('run', 'pll-t', 'pll-y')
    await press('Start the clock')
    await wait(500)
    await press('Again')
    await press('Stop the clock')
    await press('Stop the clock')
    const shown = clock()!
    expect(Number(shown)).toBeGreaterThan(0.5)
    const open = await shelf()
    await waitFor(() => expect(runsOn(open)[0]).toMatch(new RegExp(`^${shown.replace('.', '\\.')}2 of 2`)))
    expect((await attempts()).map((attempt) => attempt.recognitionMs)).toEqual([undefined, undefined])
    await user.click(within(open).getAllByRole('button', { name: /, delete$/ })[0])
    await user.click(within(open).getByRole('button', { name: 'Delete this result' }))
    await waitFor(async () => expect(await attempts()).toHaveLength(1))
    expect(runsOn(open)[0]).toMatch(/2 of 2/)
  }, 60_000)

  it('goes on with a time attack after the results were looked at, and has no case when none is left', async () => {
    const { user, press } = await withHand('run', 'pll-t', 'pll-y', 'pll-ja')
    await press('Start the clock')
    await press('Stop the clock')
    expect(screen.getByRole('button', { name: /2 of 3$/ })).toBeInTheDocument()
    await openShelf(user)
    await closeShelf(user)
    expect(screen.getByRole('button', { name: /2 of 3$/ })).toBeInTheDocument()

    await openCases(user)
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
    const open = await shelf()
    await user.click(within(open).getAllByRole('button', { name: /, delete$/ })[0])
    await user.click(within(open).getByRole('button', { name: 'Delete this result' }))
    await waitFor(async () => expect(await attempts()).toHaveLength(1))
    await closeShelf(user)
    await press('Start the clock')
    await wait(300)
    await press('Stop the clock')
    expect(await screen.findByText('Your best')).toBeInTheDocument()
  }, 60_000)

  it('opens with the cases that cost most in the solves, says what each costs, and gives way to another choice', async () => {
    const solves = Array.from({ length: 10 }, (_, index) => index)
    for (const index of solves) {
      await repositories.solves.put({ id: `s${index}`, sessionId: 'default', endedAt: 1e12 + index, startedAt: 1e12, penalty: 'none', moves: ['R'] } as never)
      const stages: Array<[string, string, number, number, number]> = [['F2L 1', 'f2l-fr-4', 800, 4, 4], ['F2L 2', 'f2l-fr-3', 900, 4, 3], ['F2L 3', 'f2l-bl-24', 3000, 15, 9], ['PLL', index % 3 ? 'pll-t' : 'pll-y', index % 3 ? 1500 : 3000, 14, 14]]
      for (const [name, caseId, executionMs, turns, neededTurns] of stages) await repositories.stages.put({ id: `s${index}:${name}`, solveId: `s${index}`, name, caseId, recognitionMs: 300, executionMs, moveCount: turns, turns, neededTurns } as never)
    }
    const user = userEvent.setup()
    const { unmount } = renderWithCube(<RemoteTrainer />)
    await user.click(await screen.findByRole('button', { name: /^Costs you most/ }, { timeout: 20_000 }))
    await user.click(within(screen.getByRole('dialog', { name: 'Practice' })).getByRole('button', { name: /Choose cases/ }))
    const cases = screen.getByRole('dialog', { name: 'Cases to practise' })
    expect(within(cases).getByRole('combobox', { name: 'Set' })).toHaveDisplayValue('Costs you most')
    expect(within(cases).getAllByRole('button', { name: /turn \+\d\.\d s$/ }).length).toBeGreaterThan(1)
    await user.click(within(cases).getAllByRole('button', { name: /turn \+\d\.\d s$/ })[0])
    await user.click(within(cases).getByRole('button', { name: 'Practise 1 case' }))
    expect(screen.getByRole('button', { name: /^Costs you most, 1 picked/ })).toBeInTheDocument()
    await openMine(user)
    await user.click(within(casesOpen()).getByRole('button', { name: 'Clear' }))
    await user.selectOptions(within(casesOpen()).getByRole('combobox', { name: 'Set' }), 'PLL')
    await user.click(within(casesOpen()).getByRole('button', { name: 'Practise all 21 cases' }))
    expect(screen.getByRole('button', { name: /^PLL\s+·/ })).toBeInTheDocument()
    unmount()
    const again = renderWithCube(<RemoteTrainer />)
    expect(await screen.findByRole('button', { name: /^PLL\s+·/ }, { timeout: 20_000 })).toBeInTheDocument()
    again.unmount()
    const mine = renderWithCube(<RemoteTrainer isForYours />)
    expect(await screen.findByRole('button', { name: /^Costs you most/ }, { timeout: 20_000 })).toBeInTheDocument()
    mine.unmount()

    setPlanHandoff({ trainer: 'cases', caseIds: ['pll-e', 'pll-v'], way: 'name' })
    renderWithCube(<RemoteTrainer wanted="PLL" />)
    expect(await screen.findByRole('button', { name: /^PLL, 2 picked\s+·\s+Name it/ }, { timeout: 20_000 })).toBeInTheDocument()
    await openMine(user)
    await user.click(within(casesOpen()).getByRole('button', { name: 'Filter' }))
    await user.click(within(casesOpen()).getByRole('button', { name: 'Repeat missed cases sooner' }))
    expect(within(casesOpen()).getByRole('button', { name: 'Practise 2 cases' })).toBeInTheDocument()
    await user.selectOptions(within(casesOpen()).getByRole('combobox', { name: 'Set' }), 'Costs you most')
    await user.click(within(casesOpen()).getByRole('button', { name: /^Practise all/ }))
    expect(screen.getByRole('button', { name: /^Costs you most\s+·\s+Drill/ })).toBeInTheDocument()
  }, 60_000)

  it('follows the solves while they are read again, until something was turned', async () => {
    const put = (index: number, isRead: boolean) => Promise.all([
      repositories.solves.put({ id: `s${index}`, sessionId: 'default', endedAt: 1e12 + index, startedAt: 1e12, penalty: 'none', moves: ['R'] } as never),
      ...([['F2L 1', 'f2l-fr-4', 800, 4, 4], ['F2L 3', 'f2l-bl-24', 3000, 15, 9], ['OLL', index % 3 ? 'oll-27' : 'oll-21', index % 3 ? 1000 : 2000, 7, 7], ['PLL', index % 3 ? 'pll-t' : 'pll-y', index % 3 ? 1500 : 3000, 14, 14], ['PLL', index % 3 ? 'pll-t' : 'pll-e', index % 3 ? 1500 : 3000, 14, 14]] as Array<[string, string, number, number, number]>)
        .map(([name, caseId, executionMs, turns, neededTurns], at) => repositories.stages.put({ id: `s${index}:${at}`, solveId: `s${index}`, name, caseId, recognitionMs: 300, executionMs, moveCount: turns, ...(isRead ? { turns, neededTurns } : {}) } as never))
    ])
    for (let index = 0; index < 10; index += 1) await put(index, false)
    const user = userEvent.setup()
    renderWithCube(<RemoteTrainer />)
    await screen.findByRole('button', { name: /^Costs you most/ }, { timeout: 20_000 })
    const shown = () => document.querySelector('[data-testid=cube-3d]')?.getAttribute('data-setup-alg')
    await waitFor(() => expect(shown()).toBeTruthy())
    for (let index = 0; index < 10; index += 1) await put(index, true)
    await act(async () => { announceSolveUpdated({ id: 's9' } as never); await new Promise((resolve) => { setTimeout(resolve, 300) }) })
    expect(shown()).toBeTruthy()
    await openMine(user)
    expect(within(casesOpen()).getAllByRole('button', { name: /^Back left/ })).toHaveLength(1)
    await user.keyboard('{Escape}')
    for (let index = 0; index < 10; index += 1) await repositories.stages.remove(`s${index}:1`)
    await act(async () => { announceSolveUpdated({ id: 's9' } as never); await new Promise((resolve) => { setTimeout(resolve, 300) }) })
    await openMine(user)
    expect(within(casesOpen()).getAllByRole('button', { name: /^Back left/ })).toHaveLength(1)
  }, 60_000)

  it('opens the results in a browser that knows no dialogs', async () => {
    const known = globalThis.HTMLDialogElement
    Reflect.deleteProperty(globalThis, 'HTMLDialogElement')
    try {
      const { shelf } = await withHand('drill', 'pll-t')
      expect(within(await shelf()).getByText(/^Nothing done in PLL yet/)).toBeInTheDocument()
    } finally {
      globalThis.HTMLDialogElement = known
    }
  }, 60_000)
})
