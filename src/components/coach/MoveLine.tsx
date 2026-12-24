import { css } from 'styled-system/css'

export function MoveLine({ label, moves, done, offTrack, back }: { label: string; moves: string[]; done: number; offTrack: boolean; back: string[] }) {
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2', w: 'full' })}>
      <p aria-label={label} className={css({ fontFamily: 'mono', fontSize: { base: '24px', md: '34px' }, fontWeight: '500', letterSpacing: '0.03em', lineHeight: '1.45', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: { base: '1.5', md: '2' } })}>
        {moves.map((move, index) => {
          const next = !offTrack && index === done
          return (
            <span
              key={`${move}-${index}`}
              data-state={index < done ? 'done' : next ? 'next' : 'pending'}
              className={css({
                px: '1.5', borderRadius: 'control', borderWidth: '1px', transition: 'color 120ms, background 120ms, opacity 120ms',
                borderColor: next ? 'green' : 'transparent', bg: next ? 'rgba(34,197,94,0.14)' : 'transparent',
                color: next ? 'green' : 'ink', opacity: index < done || offTrack ? '0.3' : '1'
              })}
            >{move}</span>
          )
        })}
      </p>
      <p aria-live="polite" className={css({ minH: '7', fontSize: 'md', color: 'inkVariant', textAlign: 'center' })}>
        {offTrack && <>
          <span className={css({ color: 'amber', fontWeight: 'semibold' })}>Wrong turn.</span>
          {back.length > 0 ? <> Go back with <span className={css({ fontFamily: 'mono', color: 'ink' })}>{back.join(' ')}</span></> : ' Working out a new way from here.'}
        </>}
      </p>
    </div>
  )
}
