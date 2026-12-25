import type { CSSProperties, ReactNode } from 'react'
import { css, cx } from 'styled-system/css'
import { token } from 'styled-system/tokens'

export type StageTone = 'calm' | 'turn' | 'right' | 'wrong'

const FLOOD: Record<Exclude<StageTone, 'calm'>, string> = {
  turn: css({ bg: 'cube.d', color: 'ink' }), right: css({ bg: 'go', color: 'ink' }), wrong: css({ bg: 'stop', color: 'ink' })
}

/** Grey text is too faint on green and orange, so on a flood every label is as dark as the words. */
export const onFlood = { [/--[\w-]+/.exec(token.var('colors.inkVariant'))?.[0] ?? '--ink-variant']: '#101114' } as CSSProperties

/**
 * Where the trainer happens. Its colour is readable from the corner of an eye that is on the cube:
 * plain while setting up, yellow when it is your turn, green for right, orange for wrong.
 */
export function Stage({ tone = 'calm', cube, children, label, wide }: { tone?: StageTone; cube?: ReactNode; children: ReactNode; label?: string; wide?: boolean }) {
  return (
    <section aria-label={label} data-tone={tone} style={tone === 'right' || tone === 'wrong' ? onFlood : undefined} className={cx(tone === 'calm' ? css({ bg: 'container', color: 'ink' }) : cx('light', FLOOD[tone]), css(
      { borderRadius: 'card', p: { base: '4', md: '8' }, display: 'grid', columnGap: '10', rowGap: { base: '3', md: '5' }, alignItems: 'center', gridTemplateColumns: 'minmax(0, 1fr)', minH: { lg: 'min(60dvh, 560px)' }, transition: 'background 140ms' },
      cube !== undefined && (wide ? { gridTemplateColumns: { base: 'minmax(0, 1fr)', lg: 'minmax(0, 5fr) minmax(0, 6fr)' } } : { gridTemplateColumns: { base: 'minmax(0, 1fr)', lg: 'minmax(0, 5fr) minmax(0, 7fr)' } })
    ))}>
      {cube !== undefined && <div className={css({ display: 'grid', placeItems: 'center', minW: '0' })}>{cube}</div>}
      <div className={css({ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: { base: '3', md: '5' }, minW: '0' })}>{children}</div>
    </section>
  )
}

export const cubeBox = css({ w: { base: 'min(42vw, 168px)', md: 'min(44dvh, 400px)' }, aspectRatio: '1' })
export const big = css({ fontSize: { base: '34px', md: 'clamp(40px, 4.2vw, 64px)' }, lineHeight: '1', fontWeight: 'heavy', letterSpacing: '-0.035em', textWrap: 'balance' })
export const clock = css({ fontSize: { base: '72px', md: 'clamp(84px, 9vw, 136px)' }, lineHeight: '0.9', fontWeight: 'heavy', letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums' })
export const say = css({ fontSize: { base: 'md', md: 'lg' }, lineHeight: '1.45', maxW: '46ch' })
export const algorithm = css({ fontSize: { base: 'lg', md: '26px' }, lineHeight: '1.4', fontWeight: 'semibold', wordSpacing: '0.18em', overflowWrap: 'anywhere' })
export const row = css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '3' })
