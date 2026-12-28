import { css } from 'styled-system/css'

export function StageKey({ colour }: { colour: string }) {
  return <span aria-hidden className={css({ w: '3.5', h: '3.5', flexShrink: '0', borderRadius: '5px', borderWidth: '2px', borderColor: 'body' })} style={{ background: colour }} />
}
