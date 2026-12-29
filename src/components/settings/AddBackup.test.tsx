import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import type { SolveRecord } from '../../domain/models'
import { clearDatabase, repositories } from '../../storage/database'
import { exportAllData } from '../../storage/transfer'
import { AddBackup } from './AddBackup'

const solve = (id: string, extra: Partial<SolveRecord> = {}) => ({ id, sessionId: 'default', puzzle: '3x3x3', scramble: 'R', scrambleGenerator: 'test', startedAt: 1000, endedAt: 12_420, penalty: 'none', analysisVersion: '9', rawEventIds: [], moves: ["R'"], ...extra }) as SolveRecord
const pick = async (text: string) => userEvent.setup().upload(screen.getByLabelText('Backup file'), new File([text], 'backup.json', { type: 'application/json' }))

beforeEach(async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))
  await clearDatabase()
})

it('brings back what the export saved, and leaves the solves here as they are', async () => {
  await repositories.solves.put(solve('lost'))
  await repositories.solves.put(solve('both'))
  const file = JSON.stringify(await exportAllData())
  await clearDatabase()
  await repositories.solves.put(solve('both', { penalty: '+2' }))
  const onAdded = vi.fn()
  render(<AddBackup onAdded={onAdded} />)
  await pick(file)
  expect(await screen.findByText(/^Added 1 solve and/)).toBeInTheDocument()
  expect(onAdded).toHaveBeenCalledOnce()
  expect((await repositories.solves.all()).map(({ id, penalty }) => [id, penalty]).sort()).toEqual([['both', '+2'], ['lost', 'none']])
  await pick(file)
  expect(await screen.findByText(/You already had every solve in it/)).toBeInTheDocument()
})

it('says what is wrong with another file and changes nothing', async () => {
  await repositories.solves.put(solve('here'))
  render(<AddBackup onAdded={() => {}} />)
  await pick('not json')
  expect(await screen.findByRole('alert')).toHaveTextContent('That is not a Smart Cube Coach backup. Choose a file made with Export all data.')
  await pick(JSON.stringify({ ...await exportAllData(), stages: undefined }))
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('This backup is damaged. Nothing was changed.'))
  expect(await repositories.solves.all()).toHaveLength(1)
})
