import { css } from 'styled-system/css'
import { chunks } from '../../domain/triggers'

/** An algorithm to read, with a gap between the runs a hand does in one motion. */
export function AlgText({ alg, size = '17px', printSize = '12px' }: { alg: string; size?: string; printSize?: string }) {
  return (
    <span className={css({ display: 'inline', fontSize: 'var(--alg)', fontWeight: 'semibold', fontVariantNumeric: 'tabular-nums', lineHeight: '1.35', _print: { fontSize: 'var(--alg-print)', lineHeight: '1.25' } })} style={{ '--alg': size, '--alg-print': printSize } as React.CSSProperties}>
      {chunks(alg).map((chunk, index) => (
        <span key={index}>{index > 0 && ' '}<span className={css({ mr: '0.5em', '&[data-trigger]': { whiteSpace: 'nowrap' } })} data-trigger={chunk.trigger?.id}>{chunk.moves.join(' ')}</span></span>
      ))}
    </span>
  )
}
