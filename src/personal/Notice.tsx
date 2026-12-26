import type { ReactNode } from 'react'
import { css } from 'styled-system/css'
import '@fontsource-variable/rubik/index.css'
import '../panda.css'

/** One message and what can be done about it, for the moments before the app itself is open. */
export function Notice({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <main className={css({ minH: '100dvh', display: 'grid', alignContent: 'center', justifyItems: 'center', p: '6', bg: 'surface', color: 'ink', fontFamily: 'sans' })}>
      <div className={css({ w: 'full', maxW: '30rem', display: 'flex', flexDirection: 'column', gap: '4' })}>
        <h1 className={css({ fontSize: { base: '34px', md: '44px' }, lineHeight: '1.05', fontWeight: 'heavy', letterSpacing: '-0.03em', textWrap: 'balance' })}>{title}</h1>
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '3', fontSize: 'md', lineHeight: '1.5' })}>{children}</div>
        {actions && <div className={css({ display: 'flex', gap: '3', flexWrap: 'wrap', pt: '2' })}>{actions}</div>}
      </div>
    </main>
  )
}
