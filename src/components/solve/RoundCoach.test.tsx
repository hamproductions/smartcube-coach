import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import type { RoundView } from '../../coaching/useRound'
import { RoundCoach } from './RoundCoach'

const loss = { kind: 'first' as const, ms: 4000, shown: 4 }
const round: RoundView = { step: 'round', best: false, ao5: 19_000, marks: [false, true, false, false, false], loss, headline: 'You stopped after the cross in 4 of 5.', cue: 'Find the first pair before you start.', rule: 'Find the first pair before you start.' }
const coach = (view: RoundView, isPaused = false) => <RoundCoach view={view} data={{ solves: [], stages: [] }} listening isPaused={isPaused} />
const words = () => screen.getByRole('region', { name: 'Coach' }).textContent

it('says one sentence after a solve, and the rest when it is asked for or in a break', async () => {
  const { rerender } = render(coach(round))
  expect(words()).toBe('You stopped after the cross in 4 of 5.')
  expect(screen.getAllByRole('button')).toHaveLength(1)

  await userEvent.setup().click(screen.getByRole('button', { name: round.headline }))
  expect(screen.getByRole('button', { name: 'Drill that now' })).toBeInTheDocument()
  await userEvent.setup().click(screen.getByRole('button', { name: round.headline }))
  expect(screen.queryByRole('button', { name: 'Drill that now' })).not.toBeInTheDocument()

  rerender(coach(round, true))
  expect(words()).toContain('Find the first pair before you start.')
  expect(screen.getByRole('button', { name: 'Drill that now' })).toBeInTheDocument()
})

it('says what to do before the first solve, and after a drill how often it still showed', () => {
  const { rerender } = render(coach({ ...round, step: 'before', marks: [] }))
  expect(words()).toBe('Find the first pair before you start.')
  rerender(coach({ ...round, change: { good: true, text: 'Less often. You stopped after the cross in 1 of 5. Before the drill: 4 of 5.' } }))
  expect(words()).toBe('Less often. You stopped after the cross in 1 of 5. Before the drill: 4 of 5.')
})
