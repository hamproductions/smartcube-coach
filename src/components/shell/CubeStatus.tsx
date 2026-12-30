import { useEffect, type ReactNode } from 'react'
import { css } from 'styled-system/css'
import { CONTACT_LOST, PLACE_LOST, SOLVE_LOST, TURNED_AWAY } from '../../device/catchUp'
import { MARKED_SOLVED, resetTrackedCubeToSolved, useCubeConnection } from '../../device/CubeConnection'
import { bluetoothSource } from '../../device/sources'
import { supportsWebBluetooth } from '../../device/webBluetooth'
import { BluetoothIcon } from '../ui/Icon'

const IDLE = 'No cube connected'
const PASSING: Record<string, { text: string; ms: number }> = {
  [MARKED_SOLVED]: { text: 'Cube is solved', ms: 2500 },
  [SOLVE_LOST]: { text: SOLVE_LOST, ms: 12_000 },
  [TURNED_AWAY]: { text: TURNED_AWAY, ms: 12_000 },
  [PLACE_LOST]: { text: PLACE_LOST, ms: 30_000 }
}

export function useConnectAction() {
  const link = useCubeConnection()
  const connect = async () => {
    if (link.connecting) return
    await link.connect(bluetoothSource({ requestInitialState: true }))
      .catch((error: unknown) => link.setStatus(error instanceof Error ? error.message : 'Could not connect to your cube. Turn a side to wake it, then try again.'))
  }
  return { link, connect }
}

const plainRaw = css.raw({
  flex: '1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '2', minH: '44px', px: '3', borderRadius: 'control', bg: 'key', color: 'onBody', fontSize: 'sm', fontWeight: 'semibold', cursor: 'pointer',
  _hover: { bg: '#3a3e46' }, _disabled: { opacity: '0.5', cursor: 'not-allowed' }, _focusVisible: { outline: '3px solid', outlineColor: 'currentColor', outlineOffset: '-3px' }
})
const plainKey = css(plainRaw)
const connectKey = css(plainRaw, { minH: '52px', bg: 'cube.u', color: 'body', fontWeight: 'bold', _hover: { bg: '#e6e8ec' } })

/** The cube itself: whether it is there, how full it is, and the rare things one does to it. */
export function CubeStatus({ onDone }: { onDone?: () => void }) {
  const { link, connect } = useConnectAction()
  const { handle, batteryLevel } = link
  return (
    <section aria-label="Cube" className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}>
      {handle ? (
        <p className={css({ display: 'flex', alignItems: 'center', gap: '2.5', fontSize: 'md', fontWeight: 'medium', fontVariantNumeric: 'tabular-nums' })}>
          <span aria-hidden className={css({ w: '3', h: '3', borderRadius: '4px', bg: 'go' })} />
          <span className={css({ minW: '0', truncate: true })}>{handle.name || 'Cube'}</span>
          {batteryLevel !== undefined && <span className={css({ ml: 'auto', color: 'onBodyDim' })}>Battery {batteryLevel}%</span>}
        </p>
      ) : (
        <button type="button" className={connectKey} disabled={link.connecting || !supportsWebBluetooth()} onClick={() => void connect().then(onDone)}>
          <BluetoothIcon size={18} />
          {link.connecting ? 'Connecting' : 'Connect cube'}
        </button>
      )}
      {!handle && !supportsWebBluetooth() && <p className={css({ fontSize: 'sm', color: 'onBodyDim' })}>Cubes need Chrome or Edge.</p>}
      <div className={css({ display: 'flex', gap: '2' })}>
        <button type="button" className={plainKey} onClick={() => { void resetTrackedCubeToSolved().then(() => link.setStatus(MARKED_SOLVED)); onDone?.() }}>My cube is solved</button>
        {handle && <button type="button" className={plainKey} onClick={() => { void link.disconnect(); onDone?.() }}>Disconnect</button>}
      </div>
      <p className={css({ fontSize: 'sm', lineHeight: '1.4', color: 'onBodyDim' })}>Turning D four times does the same. During a solve, turn any side eight times to cancel it.</p>
    </section>
  )
}

/** One small line over the foot of the page, so nothing moves and no scramble is covered. A page that asks for the cube itself says there why it is away. */
export function CubeNotice({ isSaidOnPage = false }: { isSaidOnPage?: boolean }) {
  const { handle, status, setStatus } = useCubeConnection()
  const passing = PASSING[status] ?? (status.startsWith(CONTACT_LOST) ? { text: status, ms: 12_000 } : undefined)
  useEffect(() => {
    if (!passing) return
    const timer = window.setTimeout(() => setStatus(handle ? 'Connected' : IDLE), passing.ms)
    return () => window.clearTimeout(timer)
  }, [status, handle, setStatus, passing?.ms])
  if (status === IDLE || (handle && !passing) || (!handle && isSaidOnPage)) return null
  return (
    <p role="status" className={css({ position: 'absolute', zIndex: '40', bottom: '4', left: '50%', transform: 'translateX(-50%)', w: 'max-content', maxW: 'calc(100% - 24px)', px: '4', py: '2', borderRadius: 'control', bg: 'key', color: 'onBody', fontSize: 'sm', lineHeight: '1.35', fontWeight: 'medium', textAlign: 'center', pointerEvents: 'none', _print: { display: 'none' } })}>
      {passing?.text ?? status}
    </p>
  )
}

/** Why the cube is away, under the button that brings it back. */
export function CubeAway({ otherwise }: { otherwise?: ReactNode }) {
  const { status } = useCubeConnection()
  return status === IDLE ? otherwise : <span role="status">{status}</span>
}
