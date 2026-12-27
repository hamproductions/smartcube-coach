import { useEffect } from 'react'
import { css, cx } from 'styled-system/css'
import { PLACE_LOST, SOLVE_LOST, TURNED_AWAY } from '../../device/catchUp'
import { resetTrackedCubeToSolved, useCubeConnection } from '../../device/CubeConnection'
import { bluetoothSource } from '../../device/sources'
import { supportsWebBluetooth } from '../../device/webBluetooth'
import { BluetoothIcon } from '../ui/Icon'

const IDLE = 'No cube connected'
const RESET = 'Tracking restarted from solved'
const PASSING: Record<string, { text: string; ms: number }> = {
  [RESET]: { text: 'Done. The app now treats your cube as solved.', ms: 4000 },
  [SOLVE_LOST]: { text: SOLVE_LOST, ms: 12_000 },
  [TURNED_AWAY]: { text: TURNED_AWAY, ms: 12_000 },
  [PLACE_LOST]: { text: PLACE_LOST, ms: 30_000 }
}

const key = css({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '1.5',
  minH: '44px', px: '1.5', borderRadius: 'control', bg: 'key', color: 'onBody', fontSize: '12px', fontWeight: 'medium', lineHeight: '1.15',
  whiteSpace: 'nowrap', cursor: 'pointer', transition: 'background 120ms, transform 90ms',
  _hover: { bg: '#3a3e46' }, _active: { transform: 'scale(0.96)' }, _disabled: { opacity: '0.5', cursor: 'not-allowed' },
  _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' }
})
const connectKey = css({ bg: 'cube.u', color: 'body', fontWeight: 'bold', _hover: { bg: '#e6e8ec' } })

export function useConnectAction() {
  const link = useCubeConnection()
  const connect = async () => {
    if (link.connecting) return
    await link.connect(bluetoothSource({ requestInitialState: true }))
      .catch((error: unknown) => link.setStatus(error instanceof Error ? error.message : 'Could not connect to a cube'))
  }
  return { link, connect }
}

/** `bare` leaves only the way to connect: a trainer needs no reset, and the rest is not worth a look. */
export function CubeStatus({ stacked, bare }: { stacked?: boolean; bare?: boolean }) {
  const { link, connect } = useConnectAction()
  const name = link.handle ? `${link.handle.name || 'Cube'}, ${link.handle.protocol}` : link.connecting ? 'Connecting' : IDLE
  const charge = link.batteryLevel !== undefined ? `${link.batteryLevel}%` : 'On'
  if (bare && link.handle) return null
  return (
    <div className={css({ display: 'flex', gap: '1.5', alignItems: 'stretch', justifyContent: 'flex-end' }, stacked && { flexDirection: 'column' })}>
      {link.handle && (
        <span title={link.batteryLevel !== undefined ? `${name}. Battery ${charge}` : name} className={css({ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1.5', px: '1', minH: '7', color: 'onBody', fontSize: '13px', fontWeight: 'medium', fontVariantNumeric: 'tabular-nums' })}>
          <span aria-hidden className={css({ w: '2.5', h: '2.5', borderRadius: '3px', bg: 'go' })} />
          <span className={css({ srOnly: true })}>{name}, battery</span>
          {charge}
        </span>
      )}
      {link.handle && stacked && <span aria-hidden title={name} className={css({ display: 'block', maxW: 'full', truncate: true, textAlign: 'center', fontSize: '11px', color: 'onBodyDim' })}>{link.handle.name || 'Cube'}</span>}
      {!bare && (
        <button
          type="button"
          className={cx(key, css({ whiteSpace: stacked ? 'normal' : 'nowrap' }))}
          title="Tell the app the cube in your hands is solved"
          onClick={() => { void resetTrackedCubeToSolved().then(() => link.setStatus(RESET)) }}
        >Reset cube</button>
      )}
      {link.handle
        ? <button type="button" className={key} onClick={() => void link.disconnect()}>Disconnect</button>
        : (
            <button type="button" className={cx(key, connectKey, stacked && css({ flexDirection: 'column', gap: '1', minH: '64px', whiteSpace: 'normal' }))} disabled={link.connecting || !supportsWebBluetooth()} onClick={() => void connect()}>
              <BluetoothIcon size={stacked ? 20 : 16} />
              {link.connecting ? 'Connecting' : 'Connect cube'}
            </button>
          )}
      {!link.handle && !supportsWebBluetooth() && <span className={css({ alignSelf: 'center', textAlign: 'center', fontSize: '11px', lineHeight: '1.3', color: 'onBodyDim', order: stacked ? '0' : '-1' })}>Cubes need Chrome or Edge</span>}
    </div>
  )
}

export function CubeNotice() {
  const { handle, status, setStatus } = useCubeConnection()
  useEffect(() => {
    if (!PASSING[status]) return
    const timer = window.setTimeout(() => setStatus(handle ? 'Connected' : IDLE), PASSING[status].ms)
    return () => window.clearTimeout(timer)
  }, [status, handle, setStatus])
  if (status === IDLE || (handle && !PASSING[status])) return null
  return (
    <p role="status" className={css({ flexShrink: '0', px: { base: '4', md: '8' }, py: '2.5', bg: 'body', color: 'onBody', fontSize: 'sm', borderLeftWidth: { md: '1px' }, borderColor: 'key' })}>
      {PASSING[status]?.text ?? status}
    </p>
  )
}
