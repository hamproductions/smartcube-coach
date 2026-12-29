import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { CrossPlanTrainer } from './CrossPlan'

const grading = vi.hoisted(() => ({ finish: (_?: unknown) => {}, fail: (_: Error) => {} }))
vi.mock('../../solve/Cube3D', () => ({ Cube3D: () => null }))
vi.mock('../../../domain/scramble', () => ({ generateScramble: async () => 'R U F' }))
vi.mock('../../../domain/crossPlan', async (load) => ({
  ...await load<object>(),
  gradeCrossPlan: () => new Promise((resolve, reject) => { grading.finish = resolve; grading.fail = reject }),
  optimalCrossPlan: async () => ['F', 'R']
}))

it('does not go to the next scramble while a plan is checked, and goes on when the check fails', async () => {
  const user = userEvent.setup()
  render(<CrossPlanTrainer />)
  const start = await screen.findByRole('button', { name: /start/i })
  await user.click(start)
  await user.type(await screen.findByRole('textbox'), 'F R')
  await user.click(screen.getByRole('button', { name: 'Check plan' }))
  expect(screen.getByRole('button', { name: 'Skip' })).toBeDisabled()

  grading.fail(new Error('no answer'))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Skip' })).toBeEnabled())
  expect(screen.getByText(/could not be checked/)).toBeInTheDocument()
})
