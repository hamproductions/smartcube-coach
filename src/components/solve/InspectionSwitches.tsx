import { css } from 'styled-system/css'
import { setInspection, useInspection } from '../../storage/inspection'
import { Switch } from '../ui/Switch'

/** The one switch, and what belongs to it once it is on. */
export function InspectionSwitches() {
  const rules = useInspection()
  return (
    <div role="group" aria-label="Inspection" className={css({ display: 'flex', flexDirection: 'column' })}>
      <Switch isOn={rules.isOn} onChange={(isOn) => void setInspection({ isOn })} label="15 seconds of inspection" />
      {rules.isOn && <Switch isOn={rules.hasPenalties} onChange={(hasPenalties) => void setInspection({ hasPenalties })} label="+2 after 15 seconds, DNF after 17" />}
      {rules.isOn && <Switch isOn={rules.hasSound} onChange={(hasSound) => void setInspection({ hasSound })} label="A tone at 8 and 12 seconds" />}
    </div>
  )
}
