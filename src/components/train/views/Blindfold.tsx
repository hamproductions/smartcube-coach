import { useState } from 'react'
import { css } from 'styled-system/css'
import { useCubeOn } from '../../../device/cubeRemote'
import { BlindSolve } from '../bld/BlindSolve'
import { MemoTrainer } from '../bld/MemoTrainer'
import { Segmented } from '../f2l/parts'

type Way = 'solve' | 'letters'

export function BlindfoldTrainer() {
  const cube = useCubeOn()
  const [way, setWay] = useState<Way>('solve')
  if (!cube) return <MemoTrainer />
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '5' })}>
      <div><Segmented label="Way to practise" options={['solve', 'letters'] as const} value={way} onChange={setWay} labels={{ solve: 'Solve it blind', letters: 'Type the memo' }} /></div>
      {way === 'solve' ? <BlindSolve /> : <MemoTrainer />}
    </div>
  )
}
