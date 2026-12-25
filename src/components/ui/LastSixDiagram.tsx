import { useEffect, useState } from 'react'
import { LAST_SIX } from '../../domain/caseArt'
import { DIM, HEX, defaultScheme, type ColorScheme } from './LastLayerDiagram'

const GROUND = '#101114'

/**
 * The last six edges of a Roux solve: the top seen from above, and under it the middle of the
 * bottom layer as a strip that runs from the front of the cube on the left to the back.
 */
export function LastSixDiagram({ setup, orientationOnly, size = 96, scheme = defaultScheme, label = 'Case' }: {
  setup: string
  orientationOnly?: boolean
  size?: number
  scheme?: ColorScheme
  label?: string
}) {
  const [stickers, setStickers] = useState<string[]>()
  useEffect(() => {
    let cancelled = false
    void import('../../domain/lastSix').then(({ lastSixStickers }) => lastSixStickers(setup, orientationOnly)).then((next) => { if (!cancelled) setStickers(next) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [setup, orientationOnly])

  const colour = (facelet: number) => {
    const letter = stickers?.[facelet] as keyof ColorScheme | undefined
    return letter && letter in scheme ? HEX[scheme[letter]] : DIM
  }
  const cell = (facelet: number, x: number, y: number, width: number, height: number) => (
    <rect key={facelet} x={x} y={y} width={width} height={height} rx="1.6" fill={colour(facelet)} stroke={GROUND} strokeWidth="0.8" />
  )

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={label} style={{ display: 'block' }}>
      {LAST_SIX.top.map((facelet, index) => cell(facelet, 13 + (index % 3) * 13, 6 + Math.floor(index / 3) * 13, 12.4, 12.4))}
      {cell(LAST_SIX.sides.back, 26, 0.6, 12.4, 4.8)}
      {cell(LAST_SIX.sides.left, 7.4, 19, 4.8, 12.4)}
      {cell(LAST_SIX.sides.right, 52, 19, 4.8, 12.4)}
      {cell(LAST_SIX.sides.front, 26, 45, 12.4, 4.8)}
      {LAST_SIX.bottom.map((facelet, index) => cell(facelet, [7.4, 13, 26, 39, 52][index], 52.6, [4.8, 12.4, 12.4, 12.4, 4.8][index], 10.4))}
    </svg>
  )
}
