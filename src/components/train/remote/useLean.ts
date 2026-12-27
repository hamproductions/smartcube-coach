import { useCallback, useEffect, useRef, useState } from 'react'
import { useOptionalCubeConnection } from '../../../device/CubeConnection'
import type { Lean } from '../../solve/Cube3D'
import { Pose } from './pose'

/** The gyroscope of the connected cube: how it is held, and how the cube on the screen has to lean. */
export function useLean(rotation: string, isWanted: boolean) {
  const connection = useOptionalCubeConnection()
  const subscribe = isWanted ? connection?.subscribe : undefined
  const handle = connection?.handle
  const pose = useRef<Pose>(new Pose(rotation))
  const show = useRef<Parameters<Lean>[0] | undefined>(undefined)
  const [isLive, setIsLive] = useState(false)

  useEffect(() => {
    pose.current = new Pose(rotation)
    setIsLive(false)
    show.current?.(null)
    if (!subscribe || !handle) return
    return subscribe((event) => {
      if (event.type !== 'GYRO') return
      pose.current.feel(event.quaternion)
      setIsLive(true)
      show.current?.(pose.current.lean)
    })
  }, [subscribe, handle, rotation])

  const lean = useCallback<Lean>((next) => {
    show.current = next
    next(pose.current.lean, true)
    return () => { show.current = undefined }
  }, [])
  const upright = useCallback(() => {
    pose.current.settle(1)
    show.current?.(pose.current.lean)
  }, [])

  const atOnce = useCallback(() => show.current?.(pose.current.lean, true), [])

  return { pose, lean, isLive, upright, atOnce }
}
