import { css } from 'styled-system/css'

export type MoveState = 'done' | 'next' | 'pending' | 'off-track'

const token = css.raw({
  px: '0.28em', py: '0.08em', borderRadius: '0.28em', borderWidth: '0.09em', borderColor: 'transparent',
  fontWeight: 'semibold', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', transition: 'background 90ms, opacity 120ms'
})
const looks = {
  next: css.raw({ bg: 'face', borderColor: 'body', color: 'onFace', fontWeight: 'bold' }),
  pending: css.raw({}),
  done: css.raw({ opacity: '0.28' }),
  'off-track': css.raw({ opacity: '0.28' })
}

/** A run of turns. The one to make now is the only sticker in the line. */
export function Moves({ label, moves, done, offTrack = false, faded = false, size = { base: '26px', md: '38px' }, align = 'center' }: {
  label: string
  moves: string[]
  done: number
  offTrack?: boolean
  faded?: boolean
  size?: { base: string; md: string }
  align?: 'center' | 'flex-start'
}) {
  return (
    <p aria-label={label} className={css({ display: 'flex', flexWrap: 'wrap', columnGap: '0.12em', rowGap: '0.1em', lineHeight: '1.2' })} style={{ justifyContent: align, fontSize: `clamp(${size.base}, 3.1vw, ${size.md})` }}>
      {moves.map((move, index) => {
        const state: MoveState = faded ? 'done' : index < done ? 'done' : offTrack ? 'off-track' : index === done ? 'next' : 'pending'
        return <span key={`${move}-${index}`} data-state={state} className={css(token, looks[state])}>{move}</span>
      })}
    </p>
  )
}

export function WayBack({ back, lost }: { back: string[]; lost: string }) {
  return (
    <p className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: '2', rowGap: '1', fontSize: { base: 'md', md: 'lg' }, fontWeight: 'medium' })}>
      <strong className={css({ px: '2.5', py: '0.5', borderRadius: 'control', bg: 'stop', color: 'body', fontWeight: 'bold' })}>Wrong turn</strong>
      {back.length > 0 ? <><span>Go back with</span><span className={css({ fontWeight: 'bold', fontSize: { base: 'lg', md: 'xl' } })}>{back.join(' ')}</span></> : <span>{lost}</span>}
    </p>
  )
}
