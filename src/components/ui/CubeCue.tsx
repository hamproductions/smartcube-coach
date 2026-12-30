import { css } from 'styled-system/css'
import { useLetterKeys } from '../../app/letterKeys'
import type { Side } from '../../domain/cubeHold'
import { useCubeOn } from '../../device/cubeRemote'

export const SIDE_COLOUR: Record<Side, { name: string; hex: string }> = {
  U: { name: 'white', hex: '#ffffff' }, D: { name: 'yellow', hex: '#ffd500' }, F: { name: 'green', hex: '#12b65a' },
  B: { name: 'blue', hex: '#0b5bd3' }, R: { name: 'red', hex: '#d1202a' }, L: { name: 'orange', hex: '#ff7a1f' }
}

/** The side of the cube with this centre. */
export function SideKey({ side, size = 24 }: { side: Side; size?: number }) {
  return (
    <span role="img" aria-label={`${SIDE_COLOUR[side].name} side`} className={css({ display: 'inline-block', flexShrink: '0', p: '3px', borderRadius: '30%', bg: 'body' })} style={{ width: size, height: size }}>
      <span className={css({ display: 'block', w: 'full', h: 'full', borderRadius: '28%' })} style={{ background: SIDE_COLOUR[side].hex }} />
    </span>
  )
}

/** What fires this button without touching the screen: a turn when a cube is on, a key otherwise. */
export function Cue({ hotkey }: { hotkey?: string }) {
  const cube = useCubeOn()
  const hasKeys = useLetterKeys()
  if (cube) return <span className={css({ fontSize: 'xs', fontWeight: 'medium' })}>or turn any side</span>
  if (!hotkey || (hotkey.length === 1 && !hasKeys)) return null
  return <kbd className={css({ px: '1.5', py: '0.5', borderRadius: '6px', borderWidth: '1px', borderColor: 'currentColor', fontFamily: 'sans', fontSize: '11px', fontWeight: 'medium', display: { base: 'none', md: 'inline' } })}>{hotkey}</kbd>
}

export function SkipHint() {
  if (!useCubeOn()) return null
  return <p className={css({ fontSize: 'sm', color: 'inkVariant' })}>Turn any side four times to skip.</p>
}
