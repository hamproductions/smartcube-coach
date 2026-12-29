import { act, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { clearDatabase, repositories } from '../../../storage/database'
import { fakeCube, renderWithCube } from '../cases/testing'
import { BlindSolve } from './BlindSolve'

it('begins with another cube when the connection was gone during a blind solve, and stores nothing', async () => {
  await clearDatabase()
  const cube = fakeCube()
  renderWithCube(<BlindSolve />, cube.source)
  await screen.findByText('Memorise it.', {}, { timeout: 20_000 })
  await act(async () => cube.turn('R'))
  await screen.findByText('Eyes closed.')
  await act(async () => cube.leave())
  await screen.findByText('Memorise it.', {}, { timeout: 20_000 })
  expect(await repositories.attempts.all()).toHaveLength(0)
}, 60_000)
