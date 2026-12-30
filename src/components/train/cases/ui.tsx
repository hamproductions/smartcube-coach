import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { css, cx } from 'styled-system/css'
import { useLetterKeys } from '../../../app/letterKeys'
import { useCubeOn } from '../../../device/cubeRemote'
import { Cue } from '../../ui/CubeCue'
import { DASH, primaryRaw, secondaryRaw } from '../../ui/Page'

export const focusRing = css({ _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' } })

export const mono = css({ fontFamily: 'mono', fontVariantNumeric: 'tabular-nums' })

export { card } from '../../ui/Page'

export const labelText = css({ fontSize: 'xs', color: 'inkVariant', fontWeight: 'medium' })

export function Chip({ active, count, children, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; count?: number }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cx(
        css({
          display: 'inline-flex', alignItems: 'center', gap: '2', minH: '44px', px: '4',
          borderRadius: 'control', borderWidth: '2px', borderColor: 'transparent', bg: 'container',
          color: 'ink', fontSize: 'sm', fontWeight: 'medium', cursor: 'pointer', whiteSpace: 'nowrap',
          transition: 'border-color 0.15s ease, background-color 0.15s ease',
          _hover: { borderColor: 'outline' },
          _pressed: { bg: 'ink', color: 'surface', borderColor: 'ink' },
          _disabled: { opacity: '0.4', cursor: 'not-allowed' }
        }),
        focusRing,
        className
      )}
      {...props}
    >
      {children}
      {count !== undefined && <>{' '}<span className={css({ fontSize: 'xs', opacity: '0.75' })}>{count} {count === 1 ? 'case' : 'cases'}</span></>}
    </button>
  )
}

/** A keyboard key, shown only while the keyboard is what drives the trainer. */
export function Key({ children }: { children: ReactNode }) {
  const cube = useCubeOn()
  const hasKeys = useLetterKeys()
  if (cube || (typeof children === 'string' && children.length === 1 && !hasKeys)) return null
  return <kbd className={css({ px: '1.5', py: '0.5', borderRadius: '6px', borderWidth: '1px', borderColor: 'currentColor', fontFamily: 'sans', fontSize: '11px', fontWeight: 'medium', display: { base: 'none', md: 'inline' } })}>{children}</kbd>
}

/** `turn` marks the action a turn of any side also fires. */
export function Action({ primary, compact, hotkey, turn, children, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; compact?: boolean; hotkey?: string; turn?: boolean }) {
  const look = primary ? css(primaryRaw, { gap: '3', minH: '56px', px: '6', fontSize: 'md', whiteSpace: 'nowrap' }) : css(secondaryRaw, { gap: '3', minW: '44px', px: compact ? '3' : '5', whiteSpace: 'nowrap' })
  return (
    <button type="button" className={cx(look, focusRing, className)} {...props}>
      {children}
      {(hotkey || turn) && (turn ? <Cue hotkey={hotkey} /> : <Key>{hotkey}</Key>)}
    </button>
  )
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'error'; children: ReactNode }) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={css({ px: '4', py: '3', fontSize: 'sm', bg: 'container', borderWidth: '2px', borderRadius: 'control', color: tone === 'error' ? 'error' : 'inkVariant', borderColor: tone === 'error' ? 'error' : 'transparent' })}
    >{children}</p>
  )
}

export function Stat({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'bad' }) {
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '0.5', minW: '0' })}>
      <span className={labelText}>{label}</span>
      <span className={cx(mono, css({ fontSize: 'xl', lineHeight: '1.1', fontWeight: 'bold', color: tone === 'good' ? 'good' : tone === 'bad' ? 'error' : 'ink' }))}>{value || DASH}</span>
    </div>
  )
}
