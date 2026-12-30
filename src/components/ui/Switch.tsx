import { css } from 'styled-system/css'

export function Switch({ isOn, label, onChange }: { isOn: boolean; label: string; onChange: (isOn: boolean) => void }) {
  return (
    <label className={css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4', minH: '44px', fontSize: 'md', cursor: 'pointer' })}>
      {label}
      <input type="checkbox" role="switch" checked={isOn} onChange={(event) => onChange(event.target.checked)} className={css({
        appearance: 'none', position: 'relative', w: '12', h: '7', flexShrink: '0', borderRadius: 'control', bg: 'outline', cursor: 'pointer', transition: 'background 140ms',
        _before: { content: '""', position: 'absolute', top: '3px', left: '3px', w: '22px', h: '22px', borderRadius: '7px', bg: 'cube.u', transition: 'transform 140ms' },
        _checked: { bg: 'good', _before: { transform: 'translateX(20px)' } }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' }
      })} />
    </label>
  )
}
