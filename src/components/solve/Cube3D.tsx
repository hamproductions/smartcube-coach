import { useEffect, useRef } from 'react'
import { css } from 'styled-system/css'
import { holdPermutation } from '../../domain/cubeHold'
import { remapMoveForPlayer } from '../../domain/cubedex/smartcubeParity'
import { conjugateQuaternion, gyroDisplayQuaternion, gyroSensorQuaternion, holdQuaternion, type Quaternion } from '../../domain/gyro'
import { useOptionalCubeConnection } from '../../device/CubeConnection'
import type { CubeRenderer, StickerMask } from '../cube/CubeRenderer'
import { onCubeColoursChange, readCubeColours } from '../cube/cubeColours'

const tokens = (alg: string) => alg.trim().split(/\s+/).filter(Boolean)

/** Tells the cube on the screen how to lean, for as long as it is there. */
export type Lean = (show: (orientation: Quaternion | null, isAtOnce?: boolean) => void) => () => void

export function Cube3D({ setupAlg = '', viewRotation = '', size, gyro = false, gyroResetKey, highlight, orientation, mask, from = 'right', lean }: { setupAlg?: string; viewRotation?: string; size?: number; gyro?: boolean; gyroResetKey?: number; highlight?: string[]; orientation?: Quaternion | null; mask?: StickerMask; from?: 'left' | 'right'; lean?: Lean }) {
  const host = useRef<HTMLDivElement | null>(null)
  const renderer = useRef<CubeRenderer | null>(null)
  const applied = useRef('')
  const wanted = useRef('')
  const connection = useOptionalCubeConnection()
  const subscribe = gyro ? connection?.subscribe : undefined
  const handle = connection?.handle
  const basis = useRef<Quaternion | null>(null)
  const holdRef = useRef<Quaternion>(holdQuaternion(viewRotation))
  holdRef.current = holdQuaternion(viewRotation)
  const highlightKey = highlight?.join(' ') ?? ''
  const highlightRef = useRef(highlightKey)
  highlightRef.current = highlightKey

  const seen = useRef({ mask, from })
  seen.current = { mask, from }

  const sync = () => {
    const cube = renderer.current
    if (!cube) return
    const next = wanted.current
    const previous = applied.current
    if (next === previous) return
    if (previous && next.startsWith(previous) && (next.length === previous.length || next[previous.length] === ' ')) {
      cube.enqueue(tokens(next.slice(previous.length)))
    } else {
      cube.reset()
      cube.applyInstant(tokens(next))
    }
    applied.current = next
  }

  useEffect(() => {
    const rotation = viewRotation.trim()
    const perm = holdPermutation(rotation)
    const moves = tokens(setupAlg)
    const plainFaceTurns = moves.every((move) => /^[URFDLB](2'?|')?$/.test(move))
    wanted.current = plainFaceTurns
      ? [rotation, ...moves.map((move) => remapMoveForPlayer(move, perm))].filter(Boolean).join(' ')
      : [setupAlg.trim(), rotation].filter(Boolean).join(' ')
    sync()
  }, [setupAlg, viewRotation])

  useEffect(() => {
    const element = host.current
    if (!element || navigator.userAgent.includes('jsdom')) return
    let disposed = false
    let observer: ResizeObserver | undefined
    const applyColours = () => { void readCubeColours().then((colours) => { if (!disposed) renderer.current?.setColours(colours) }).catch(() => undefined) }
    const stopColours = onCubeColoursChange(applyColours)
    void import('../cube/CubeRenderer').then(({ CubeRenderer }) => {
      if (disposed) return
      const cube = new CubeRenderer()
      renderer.current = cube
      element.appendChild(cube.canvas)
      observer = new ResizeObserver(([entry]) => cube.resize(entry.contentRect.width, entry.contentRect.height))
      observer.observe(element)
      cube.resize(element.clientWidth, element.clientHeight)
      applied.current = ''
      sync()
      cube.highlight(highlightRef.current ? highlightRef.current.split(' ') : null)
      cube.mask(seen.current.mask ?? null)
      cube.lookFrom(seen.current.from)
      applyColours()
      if (orientationRef.current) cube.setOrientation(orientationRef.current)
      cube.start()
    })
    return () => {
      disposed = true
      stopColours()
      observer?.disconnect()
      renderer.current?.canvas.remove()
      renderer.current?.dispose()
      renderer.current = null
    }
  }, [])

  useEffect(() => {
    renderer.current?.highlight(highlightKey ? highlightKey.split(' ') : null)
  }, [highlightKey])

  useEffect(() => {
    renderer.current?.mask(seen.current.mask ?? null)
  }, [mask?.style, mask?.top])

  useEffect(() => {
    renderer.current?.lookFrom(from)
  }, [from])

  const orientationRef = useRef(orientation)
  if (!lean) orientationRef.current = orientation
  useEffect(() => {
    if (orientation === undefined) return
    renderer.current?.setOrientation(orientation)
  }, [orientation?.x, orientation?.y, orientation?.z, orientation?.w, orientation === null])

  useEffect(() => lean?.((orientation, isAtOnce) => {
    orientationRef.current = orientation
    renderer.current?.setOrientation(orientation, isAtOnce)
  }), [lean])

  /** Read afresh when a scramble is done, because that hold is known. Until the next one the cube keeps its place in space. */
  useEffect(() => {
    if (gyroResetKey !== undefined) basis.current = null
  }, [gyroResetKey])

  useEffect(() => {
    basis.current = null
    if (lean) return
    renderer.current?.setOrientation(null)
    if (!subscribe) return
    return subscribe((event) => {
      if (event.type !== 'GYRO') return
      const sensor = gyroSensorQuaternion(event.quaternion)
      if (!sensor) return
      basis.current ??= conjugateQuaternion(sensor)
      renderer.current?.setOrientation(gyroDisplayQuaternion(basis.current, sensor, holdRef.current))
    })
  }, [subscribe, handle, lean])

  return (
    <div
      ref={host}
      data-testid="cube-3d"
      data-setup-alg={setupAlg}
      data-view-rotation={viewRotation}
      title={gyro ? 'Hold the cube with white on top and green in front, then click to reset the gyro' : undefined}
      onClick={gyro ? () => { basis.current = null } : undefined}
      className={css({ position: 'relative', flexShrink: 0, maxW: 'full' })}
      style={{ width: size ?? '100%', height: size ?? '100%' }}
    />
  )
}
