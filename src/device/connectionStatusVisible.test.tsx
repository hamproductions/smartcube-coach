import { act, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CubeNotice, CubeStatus } from '../components/shell/CubeStatus'
import { CubeConnectionProvider, useCubeConnection } from './CubeConnection'
import type { CubeInputSource } from './inputSource'

const failingSource = (progress: string, failure: string): CubeInputSource => ({
  id: 'failing',
  label: 'Failing cube',
  async start(_onEvent, onStatus) {
    onStatus(progress)
    throw new Error(failure)
  }
})

let link: ReturnType<typeof useCubeConnection> | undefined
function Capture() {
  link = useCubeConnection()
  return null
}

describe('connection status in the shell', () => {
  it('shows why a connection failed instead of staying silent', async () => {
    Object.defineProperty(navigator, 'bluetooth', { value: {}, configurable: true })
    render(<CubeConnectionProvider><Capture /><CubeStatus /><CubeNotice /></CubeConnectionProvider>)
    expect(screen.getByRole('button', { name: 'Connect cube' })).toBeEnabled()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    await act(async () => {
      await link?.connect(failingSource('Reading advertisements…', 'Unable to determine cube MAC address, connection is not possible!')).catch(() => undefined)
    })

    expect(screen.getByRole('status')).toHaveTextContent('Unable to determine cube MAC address, connection is not possible!')
  })
})
