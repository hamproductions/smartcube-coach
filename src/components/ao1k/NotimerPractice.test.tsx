import { StrictMode } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { repositories } from '../../storage/database'
import { createNotimerChecklistStore } from '../../storage/notimerStore'
import { NotimerPractice } from './NotimerPractice'

vi.mock('../solve/Cube3D', () => ({ Cube3D: () => null }))
vi.mock('../../domain/scramble', () => ({ generateScramble: async () => 'R U F' }))

it('stores each solve once, also when the page starts twice or Next is pressed twice, and keeps the list', async () => {
  const user = userEvent.setup()
  const store = createNotimerChecklistStore()
  const page = <StrictMode><NotimerPractice store={store} /></StrictMode>
  const { unmount } = render(page)
  const [addBefore] = await screen.findAllByRole('button', { name: /Add item/ })
  await user.click(addBefore)
  await user.type(screen.getByRole('textbox'), 'Plan the cross{Enter}')
  await screen.findByLabelText('Toggle Plan the cross')

  const goOn = screen.getByRole('button', { name: /Next solve/ })
  fireEvent.click(goOn)
  fireEvent.click(goOn)
  await screen.findByText('Solve 2')
  unmount()

  render(page)
  await screen.findByText('Solve 2')
  expect(screen.getByLabelText('Toggle Plan the cross')).toBeInTheDocument()
  const { solves } = (await repositories.settings.get('ao1k-notimer-checklist'))?.value as { solves: Array<{ sequence: number }> }
  expect(solves.map(({ sequence }) => sequence)).toEqual([0, 1])
})
