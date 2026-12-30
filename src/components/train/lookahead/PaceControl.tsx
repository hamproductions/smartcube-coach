import { css } from 'styled-system/css'
import { PACES, PACE_LABEL, type Pace } from './remember'

export function PaceControl({ pace, onChange }: { pace: Pace; onChange: (pace: Pace) => void }) {
  return (
    <div role="group" aria-label="Pace" className={css({ display: 'flex', alignItems: 'center', gap: '2' })}>
      <span className={css({ fontSize: 'xs', color: 'inkVariant' })}>Pace</span>
      <div className={css({ display: 'inline-flex', p: '4px', gap: '3px', borderRadius: 'sticker', bg: 'body' })}>
        {PACES.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={pace === option}
            onClick={() => onChange(option)}
            className={css(css.raw({ minH: 'touch', minW: '16', px: '3', borderRadius: '9px', fontSize: 'sm', fontWeight: 'semibold', cursor: 'pointer', color: 'onBodyDim', bg: 'key', _hover: { color: 'onBody' }, _focusVisible: { outline: '3px solid', outlineColor: 'currentColor', outlineOffset: '-3px' } }), pace === option ? css.raw({ bg: 'face', color: 'onFace', _hover: { color: 'onFace' } }) : undefined)}
          >
            {PACE_LABEL[option]}
          </button>
        ))}
      </div>
    </div>
  )
}
