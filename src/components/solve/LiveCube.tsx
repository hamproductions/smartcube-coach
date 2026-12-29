import { memo } from 'react'
import type { CaptureSnapshot } from '../../device/capture'
import { useHoldRotation } from '../train/cases/hooks'
import { Cube3D } from './Cube3D'

/** The cube in the hands. Without a connected one it is the cube the scramble makes, to check against. */
export function liveAlg({ startAlg = '', scramble, scrambleMoves, solveMoves }: CaptureSnapshot, connected: boolean) {
  const isUntouched = scrambleMoves.length + solveMoves.length === 0
  return [startAlg, ...(isUntouched && !connected ? [scramble] : [...scrambleMoves, ...solveMoves])].filter(Boolean).join(' ')
}

/** Drawn again only when the cube is turned, however often the page around it changes. */
export const LiveCube = memo(function LiveCube({ alg, scrambledAt }: { alg: string; scrambledAt?: number }) {
  return <Cube3D gyro gyroResetKey={scrambledAt} viewRotation={useHoldRotation()} setupAlg={alg} />
})
