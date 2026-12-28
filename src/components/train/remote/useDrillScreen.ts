import { useCallback, useState } from 'react'
import { useStepAside } from '../../../app/stepAside'
import { useCubeOn, useTurning } from '../../../device/cubeRemote'
import { useCubeInUse } from '../../../device/restingCube'
import { useHoldRotation, useKeys } from '../cases/hooks'
import { usePractising } from './parts'
import { useLean } from './useLean'
import { useLookAround } from './useLookAround'

/** What every drill on the screen's cube shares: how the cube leans or is dragged, the keys, and the page that steps aside. */
export function useDrillScreen() {
  usePractising()
  const rotation = useHoldRotation()
  const [isOpen, setIsOpen] = useState(false)
  const { pose, lean: held, isLive, upright, atOnce } = useLean(rotation, true)
  const { lean, straighten, tip, handlers } = useLookAround(held, !isLive)
  const place = useCallback(() => { atOnce(); straighten() }, [atOnce, straighten])
  useStepAside(useTurning(useCubeOn()), true)
  return { rotation, isOpen, setIsOpen, pose, lean, isLive, upright, place, tip, drag: handlers }
}

export function useDrillKeys(isOn: boolean, isRunning: boolean, tip: (across: number, down: number) => void, go: (to: 'next' | 'again') => void, ask: () => void) {
  useCubeInUse(isRunning)
  useKeys((key) => {
    if (key === 'ArrowRight' || key === 'n') go('next')
    else if (key === 'ArrowLeft' || key === 'b') go('again')
    else if (key === 'h') ask()
    else if (key === 'ArrowUp' || key === 'ArrowDown') tip(0, key === 'ArrowUp' ? -1 : 1)
    else if (key === ',' || key === '.') tip(key === ',' ? -1 : 1, 0)
    else return false
    return true
  }, isOn)
}
