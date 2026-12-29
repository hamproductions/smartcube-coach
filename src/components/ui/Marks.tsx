import { css } from 'styled-system/css'

const FIVE = 5

/** One sticker for each of five, green when it went as it should. */
export function Marks({ marks, label }: { marks: boolean[]; label: string }) {
  return (
    <span role="img" aria-label={`${marks.filter(Boolean).length} of ${marks.length} ${label}`} className={css({ display: 'flex', gap: '3px', p: '3px', bg: 'body', borderRadius: '8px' })}>
      {Array.from({ length: FIVE }, (_, index) => <span key={index} className={css({ w: '4', h: '4', borderRadius: '5px', bg: marks[index] === undefined ? 'key' : marks[index] ? 'go' : 'stop' })} />)}
    </span>
  )
}
