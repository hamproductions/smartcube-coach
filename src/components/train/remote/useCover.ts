import { useEffect, useState } from 'react'
import { subscribeResolvedMoves } from '../../../device/CubeConnection'
import { OUT_OF_PLAN_MS } from './crossRun'

/** Covered from the first turn of an attempt until it stands still for too long. Then it stays in sight until the next attempt. */
export function useCover(isTurning: boolean) {
  const [isOut, setIsOut] = useState(false)
  useEffect(() => {
    if (!isTurning) return setIsOut(false)
    let timer: number | undefined
    const wait = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setIsOut(true), OUT_OF_PLAN_MS)
    }
    wait()
    const stop = subscribeResolvedMoves(wait)
    return () => { stop(); window.clearTimeout(timer) }
  }, [isTurning])
  return isTurning && !isOut
}
