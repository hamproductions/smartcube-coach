import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { clearDatabase, repositories } from '../../../storage/database'
import { twoLookOllCases } from '../../../domain/training'
import { CaseListTrainer, NameTheCaseTrainer } from '../views/CaseTools'
import { chooseSetup, renderWithCube } from './testing'

describe('Tools for cases', () => {
  beforeEach(async () => clearDatabase())
  afterEach(async () => clearDatabase())

  it('walks setup one row at a time and remembers it for the next visit', async () => {
    const user = userEvent.setup()
    const { unmount } = renderWithCube(<NameTheCaseTrainer />)

    expect(await screen.findByRole('heading', { name: 'Choose a set' }, { timeout: 20_000 })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^PLL \d+ cases$/ }))
    expect(screen.getByRole('heading', { name: 'Choose a subset' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Choose a set' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^All subsets 21 cases$/ }))
    expect(screen.getByRole('heading', { name: 'Choose which cases' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^All 21 cases$/ }))
    expect(screen.getByRole('button', { name: /^Start, 21 cases/ })).toBeEnabled()
    unmount()

    renderWithCube(<NameTheCaseTrainer />)
    expect(await screen.findByRole('button', { name: /^Start, 21 cases/ }, { timeout: 20_000 })).toBeEnabled()
    expect(screen.getByRole('button', { name: /^Set PLL/ })).toBeInTheDocument()
  }, 60_000)

  it('lists per-case statistics in Review mode', async () => {
    const user = userEvent.setup()
    renderWithCube(<CaseListTrainer />)
    await chooseSetup(user, /^OLL \d+ cases$/)
    expect(screen.getByRole('heading', { name: 'Case statistics' })).toBeInTheDocument()
    expect(screen.getByText(/^No attempts yet\./)).toBeInTheDocument()
  }, 60_000)

  it('asks for the case from two sides only and records the choice', async () => {
    const user = userEvent.setup()
    renderWithCube(<NameTheCaseTrainer />)
    await chooseSetup(user, /^OLL \d+ cases$/)
    await user.click(screen.getByRole('button', { name: /^Start,/ }))

    expect(await screen.findByRole('heading', { name: 'Which case is this?' })).toBeInTheDocument()
    for (const side of ['Front', 'Right']) {
      const stickers = await screen.findByRole('group', { name: `${side} stickers` }, { timeout: 15_000 })
      expect(within(stickers).getAllByRole('img').map((sticker) => sticker.getAttribute('aria-label'))).toHaveLength(3)
    }
    expect(screen.queryByLabelText('Case diagram')).not.toBeInTheDocument()

    const choices = screen.getAllByRole('button').filter((button) => /^\d/.test(button.textContent ?? ''))
    expect(choices).toHaveLength(4)
    await user.keyboard('1')
    await screen.findByLabelText('Verdict')
    await waitFor(async () => {
      const [attempt] = await repositories.attempts.all()
      expect(attempt.family).toBe('recognition')
      expect(attempt.protocol).toBe('multiple-choice')
      expect(attempt.answerCorrect).toBe(attempt.answer === attempt.expectedAnswer)
    })
  }, 60_000)

  it('sets the learning state of every shown case in one action', async () => {
    const user = userEvent.setup()
    renderWithCube(<CaseListTrainer />)
    await chooseSetup(user, /^PLL \d+ cases$/)
    await user.click(screen.getByRole('button', { name: 'Mark all learning' }))

    await waitFor(async () => {
      const pll = (await repositories.algorithms.all()).filter((record) => record.set === 'PLL')
      expect(pll.length).toBe(21)
      expect(pll.every((record) => record.mastery === 0.4)).toBe(true)
    })
    expect(screen.getByText('21 cases marked learning.')).toBeInTheDocument()
  }, 60_000)

  it('adds a personal case only with every field, normalising curly quotes through the move preview', async () => {
    const user = userEvent.setup()
    renderWithCube(<CaseListTrainer />)
    await chooseSetup(user, /^PLL \d+ cases$/)

    await user.type(screen.getByRole('textbox', { name: 'New case name' }), 'My bracket insert')
    await user.type(screen.getByRole('textbox', { name: 'New case algorithm' }), 'R U R‘ U‘')
    expect(screen.getByRole('button', { name: 'Add personal case' })).toBeDisabled()
    const preview = screen.getByLabelText('Move preview')
    expect(within(preview).getAllByText(/^(R|U|R'|U')$/).map((node) => node.textContent)).toEqual(['R', 'U', "R'", "U'"])
    expect(within(preview).getByText('4 moves')).toBeInTheDocument()

    await user.type(screen.getByRole('textbox', { name: 'New case subset' }), 'Insert')
    await user.click(screen.getByRole('button', { name: 'Add personal case' }))
    expect(await screen.findByText('My bracket insert added to PLL.')).toBeInTheDocument()
    const record = (await repositories.algorithms.all()).find((item) => item.name === 'My bracket insert')
    expect(record?.algorithm).toBe("R U R' U'")
    expect(record?.setup).toBe("U R U' R'")

  }, 60_000)

  it('offers the sub-catalogues and the ported cubedex sets with their real counts', async () => {
    const user = userEvent.setup()
    renderWithCube(<CaseListTrainer />)
    expect(await screen.findByRole('button', { name: /^OCLL 7 cases$/ }, { timeout: 20_000 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^2-Look PLL 6 cases$/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^2-Look OLL 10 cases$/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^COLL 40 cases$/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^CMLL 42 cases$/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^WVLS 27 cases$/ })).toBeInTheDocument()

    const twoLook = (await repositories.algorithms.all()).filter((record) => twoLookOllCases([record]).length > 0).map((record) => record.id).sort()
    expect(twoLook).toEqual(['eoll-dot', 'eoll-l', 'eoll-line', 'oll-21', 'oll-22', 'oll-23', 'oll-24', 'oll-25', 'oll-26', 'oll-27'])

    await user.click(screen.getByRole('button', { name: /^WVLS 27 cases$/ }))
    await waitFor(async () => expect((await repositories.algorithms.all()).filter((record) => record.id.startsWith('cubedex-wvls-'))).toHaveLength(27), { timeout: 20_000 })
    await user.click(await screen.findByRole('button', { name: /^0 Oriented 8 cases$/ }, { timeout: 20_000 }))
    await user.click(screen.getByRole('button', { name: /^All 8 cases$/ }))
    expect(screen.getByRole('button', { name: /^Subset 0 Oriented/ })).toBeInTheDocument()
  }, 60_000)

})
