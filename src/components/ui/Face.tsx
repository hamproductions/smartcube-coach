import { css } from 'styled-system/css'

const STICKERS = { x: 'transparent', '.': '#40444d', w: '#ffffff', y: '#ffd500', g: '#12b65a', b: '#0b5bd3', r: '#d1202a', o: '#ff7a1f' } as const

/** A face drawn as nine stickers on black plastic. */
export function Face({ stickers, size = 72 }: { stickers: string; size?: number }) {
  return (
    <svg viewBox="0 0 31 31" width={size} height={size} aria-hidden className={css({ flexShrink: '0', display: 'block' })}>
      <rect width="31" height="31" rx="4" fill="#101114" />
      {[...stickers].map((key, index) => <rect key={index} x={2 + (index % 3) * 9.25} y={2 + Math.floor(index / 3) * 9.25} width="8.5" height="8.5" rx="2" fill={STICKERS[key as keyof typeof STICKERS] ?? STICKERS['.']} />)}
    </svg>
  )
}
