import userEvent from '@testing-library/user-event'
import { render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { clearDatabase } from './storage/database'
import App from './App'

describe('Smart Cube Coach', () => {
  beforeEach(async () => { window.location.hash = ''; await clearDatabase() })
  afterEach(clearDatabase)

  it('opens on the coach with a session ready before any solve exists', async () => {
    render(<App />)

    expect(await screen.findByRole('heading', { level: 1, name: 'Cross into the first pair' }, { timeout: 10_000 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /start, 10 minutes/i })).toBeEnabled()
  })

  it('renders an honest first-run state without seeded solve telemetry', async () => {
    window.location.hash = '#/solve'
    render(<App />)

    expect(await screen.findByRole('button', { name: 'Your solves, Normal' }, { timeout: 10_000 })).toBeInTheDocument()
    expect(screen.queryByText('23.10')).not.toBeInTheDocument()
    expect(screen.queryByText('Second-pair lookahead stalls')).not.toBeInTheDocument()
    expect(screen.queryByText('Demo telemetry · 72%')).not.toBeInTheDocument()
  })

  it('offers every primary destination exactly once in the primary navigation', async () => {
    render(<App />)
    const nav = await screen.findByRole('navigation', { name: 'Primary' }, { timeout: 10_000 })
    for (const label of ['Coach', 'Solve', 'Train', 'Sheets', 'Browse']) expect(within(nav).getAllByRole('link', { name: label })).toHaveLength(1)
    await userEvent.setup().click(within(nav).getByRole('button', { name: 'Menu' }))
    const menu = screen.getByRole('dialog', { name: 'Menu' })
    for (const label of ['Stats', 'Settings']) expect(within(menu).getByRole('link', { name: label })).toBeInTheDocument()
    expect(within(menu).getByRole('button', { name: 'My cube is solved' })).toBeInTheDocument()
  })

  it('keeps old Study addresses working inside Browse', async () => {
    window.location.hash = '#/study/read'
    render(<App />)

    expect(await screen.findByRole('link', { name: 'Read a solve', current: 'page' }, { timeout: 10_000 })).toBeInTheDocument()
  })

  it('opens a blank reconstruction editor instead of fabricated moves', async () => {
    window.location.hash = '#/study/reconstruct'
    render(<App />)

    await waitFor(() => expect(screen.getByLabelText('Scramble')).toHaveValue(''))
    expect(screen.getByLabelText('Reconstruction')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Solve state' })).toBeDisabled()
    expect(screen.queryByRole('heading', { name: 'Editable reconstruction' })).not.toBeInTheDocument()
  })
})
