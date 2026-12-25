import { css } from 'styled-system/css'
import { Moves, WayBack } from '../ui/Moves'

export function MoveLine({ label, moves, done, offTrack, back }: { label: string; moves: string[]; done: number; offTrack: boolean; back: string[] }) {
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3', w: 'full' })}>
      <Moves label={label} moves={moves} done={done} offTrack={offTrack} size={{ base: '28px', md: '46px' }} />
      <div aria-live="polite" className={css({ minH: '9' })}>{offTrack && <WayBack back={back} lost="Working out a new way from here." />}</div>
    </div>
  )
}
