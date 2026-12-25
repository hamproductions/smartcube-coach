import { css } from 'styled-system/css'
import type { Hand, Motion, Part } from '../../domain/hands/fingerTricks'

/** Little finger to index as they stand in the left hand, and the thumb across the palm. */
const FINGERS: Array<{ part?: Part; x: number; top: number }> = [{ x: 0, top: 6 }, { part: 'ring', x: 5, top: 2 }, { part: 'middle', x: 10, top: 0 }, { part: 'index', x: 15, top: 2.5 }]

function HandShape({ side, lit }: { side: Hand; lit: Part[] }) {
  const paint = (part?: Part) => (part && lit.includes(part) ? 'var(--finger)' : 'var(--still)')
  return (
    <g transform={side === 'left' ? undefined : 'translate(54 0) scale(-1 1)'}>
      {FINGERS.map(({ part, x, top }) => <rect key={x} x={x} y={top} width="4.2" height={16 - top} rx="2.1" fill={paint(part)} />)}
      <rect x="0" y="13" width="19.2" height="13" rx="4" fill={paint('wrist')} />
      <rect x="17" y="13.5" width="4.2" height="11" rx="2.1" transform="rotate(-38 19 19)" fill={paint('thumb')} />
    </g>
  )
}

/** Two hands seen from behind, with what does the work lit. */
export function Hands({ motion, size = 40 }: { motion: Motion; size?: number }) {
  return (
    <svg viewBox="0 0 54 27" width={size} height={size / 2} aria-hidden className={css({ flexShrink: '0', display: 'block', '--finger': '{colors.face}', '--still': '{colors.outline}' })}>
      <HandShape side="left" lit={motion.hand === 'left' ? motion.parts : []} />
      <HandShape side="right" lit={motion.hand === 'right' ? motion.parts : []} />
    </svg>
  )
}

export function MotionList({ motions }: { motions: Motion[] }) {
  return (
    <ul aria-label="Finger tricks" className={css({ listStyle: 'none', m: '0', p: '0', w: 'full', display: 'flex', flexDirection: 'column', gap: '2', textAlign: 'left' })}>
      {motions.map((motion, index) => (
        <li key={index} className={css({ display: 'grid', gridTemplateColumns: '2.1em 44px minmax(0, 1fr)', alignItems: 'center', columnGap: '1.5', fontSize: 'sm', lineHeight: '1.25' })}>
          {motion.grip && <strong className={css({ gridColumn: '1 / -1', pb: '1', fontWeight: 'semibold' })}>{motion.grip}</strong>}
          <strong className={css({ fontWeight: 'bold' })}>{motion.move}</strong>
          <Hands motion={motion} size={44} />
          <span>{motion.text}</span>
        </li>
      ))}
    </ul>
  )
}
