import { useState } from 'react'
import { css } from 'styled-system/css'
import { resetTrackedCubeToSolved, useCubeConnection } from '../../device/CubeConnection'
import type { CubeInputHandle } from '../../device/inputSource'
import { primaryButton, secondaryButton } from '../ui/Page'
import { NO_BLUETOOTH, useConnectCube } from './pieces'

let confirmed: CubeInputHandle | undefined

export function CubeCheck() {
  const cube = useConnectCube()
  const { handle } = useCubeConnection()
  const [told, setTold] = useState(confirmed)
  const confirm = () => { confirmed = handle; setTold(handle) }
  if (!cube.connected) {
    const message = !cube.supported ? NO_BLUETOOTH : `${cube.status.replace(/\.$/, '')}.`
    return (
      <div role="status" className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '3', w: 'full', maxW: '46rem', p: '4', bg: 'container', borderWidth: '1px', borderColor: 'floating', borderRadius: 'card', fontSize: 'sm' })}>
        <span>{message}{cube.supported && ' Your progress is kept. Solve the cube before you connect.'}</span>
        {cube.supported && <button type="button" className={primaryButton} disabled={cube.connecting} onClick={() => void cube.connect()}>{cube.connecting ? 'Connecting' : 'Connect cube'}</button>}
      </div>
    )
  }
  if (told === handle) return null
  return (
    <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '3', fontSize: 'sm', color: 'inkVariant' })}>
      <span>Does this match your cube? If not, solve yours first.</span>
      <span className={css({ display: 'flex', gap: '2' })}>
        <button type="button" className={secondaryButton} onClick={confirm}>It matches</button>
        <button type="button" className={secondaryButton} onClick={() => { void resetTrackedCubeToSolved().then(confirm) }}>Mine is solved now</button>
      </span>
    </div>
  )
}
