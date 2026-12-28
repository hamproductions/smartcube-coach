import { css } from 'styled-system/css'
import { setInspection, useInspection, type Inspection } from '../../storage/inspection'

/** The one switch, and what belongs to it once it is on. */
export function InspectionSwitches() {
  const rules = useInspection()
  return (
    <div role="group" aria-label="Inspection" className={css({ display: 'flex', flexDirection: 'column' })}>
      <Switch name="isOn" rules={rules} label="15 seconds of inspection" />
      {rules.isOn && <Switch name="hasPenalties" rules={rules} label="+2 after 15 seconds, DNF after 17" />}
      {rules.isOn && <Switch name="hasSound" rules={rules} label="A tone at 8 and 12 seconds" />}
    </div>
  )
}

function Switch({ name, rules, label }: { name: keyof Inspection; rules: Inspection; label: string }) {
  return (
    <label className={css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4', minH: '44px', fontSize: 'md', cursor: 'pointer' })}>
      {label}
      <input type="checkbox" role="switch" checked={rules[name]} onChange={(event) => void setInspection({ [name]: event.target.checked })} className={css({
        appearance: 'none', position: 'relative', w: '12', h: '7', flexShrink: '0', borderRadius: 'control', bg: 'outline', cursor: 'pointer', transition: 'background 140ms',
        _before: { content: '""', position: 'absolute', top: '3px', left: '3px', w: '22px', h: '22px', borderRadius: '7px', bg: 'cube.u', transition: 'transform 140ms' },
        _checked: { bg: 'go', _before: { transform: 'translateX(20px)' } }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' }
      })} />
    </label>
  )
}
