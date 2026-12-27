import { useRef, useState } from 'react'
import { css } from 'styled-system/css'
import { cubeAgrees, resetTrackedCubeToSolved, useCubeConnection } from '../../device/CubeConnection'
import { useCubeTurns } from '../../device/cubeRemote'
import type { CubeInputHandle } from '../../device/inputSource'
import { primaryButton, secondaryButton } from '../ui/Page'
import { NO_BLUETOOTH, useConnectCube } from './pieces'

/** Turning along with the scramble is the answer, so nobody has to reach for a button. */
const TURNS_THAT_AGREE = 6

let confirmed: CubeInputHandle | undefined

/** Only a real solve needs the app and the cube to agree. In the drills the cube is the one on the screen. */
export function CubeCheck({ isReal }: { isReal: boolean }) {
  const cube = useConnectCube()
  const { handle } = useCubeConnection()
  const [told, setTold] = useState(confirmed)
  const confirm = () => { confirmed = handle; setTold(handle) }
  const turns = useRef(0)
  useCubeTurns(isReal && cube.connected && told !== handle, () => {
    turns.current += 1
    if (turns.current >= TURNS_THAT_AGREE) confirm()
  }, 0)
  if (!cube.connected) {
    const message = !cube.supported ? NO_BLUETOOTH : `${cube.status.replace(/\.$/, '')}.`
    return (
      <div role="status" className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '3', w: 'full', maxW: '46rem', p: '4', bg: 'container', color: 'ink', borderRadius: 'card', fontSize: 'md', fontWeight: 'medium' })}>
        <span>{message}{cube.supported && ' Your progress is kept.'}</span>
        {cube.supported && <button type="button" className={primaryButton} disabled={cube.connecting} onClick={() => void cube.connect()}>{cube.connecting ? 'Connecting' : 'Connect cube'}</button>}
      </div>
    )
  }
  if (!isReal || told === handle || cubeAgrees()) return null
  return (
    <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '3', px: '4', py: '3', bg: 'container', color: 'ink', borderRadius: 'card', fontSize: 'md', fontWeight: 'medium' })}>
      <span>Does this match your cube? Then just turn. If not, solve yours first.</span>
      <span className={css({ display: 'flex', gap: '2' })}>
        <button type="button" className={secondaryButton} onClick={confirm}>It matches</button>
        <button type="button" className={secondaryButton} onClick={() => { void resetTrackedCubeToSolved().then(confirm) }}>Mine is solved now</button>
      </span>
    </div>
  )
}
