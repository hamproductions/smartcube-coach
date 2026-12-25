import { useEffect, type ReactNode } from 'react'
import { css, cx } from 'styled-system/css'
import { routeHref } from '../../app/route'
import type { SheetInfo } from '../../sheets/sheets'
import { Band, bandSecondary, pageFrameRaw } from '../ui/Page'

export const wideColumns = css.raw({ gridTemplateColumns: { base: 'minmax(16px, 1fr) minmax(0, 1320px) minmax(16px, 1fr)', md: 'minmax(24px, 1fr) minmax(0, 1320px) minmax(24px, 1fr)' } })

/** Paper is white: a sheet printed from the dark look borrows the light one, and the page ground stays off the paper. */
function useLightPaper() {
  useEffect(() => {
    const root = document.documentElement
    const grounds = [root, document.body]
    let dark = false
    const before = () => {
      dark = dark || root.classList.contains('dark')
      root.classList.remove('dark')
      for (const ground of grounds) ground.style.background = 'white'
    }
    const after = () => {
      if (dark) root.classList.add('dark')
      dark = false
      for (const ground of grounds) ground.style.background = ''
    }
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => { window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after); after() }
  }, [])
}

/** Title, print and the way back, the same on every sheet. `actions` sit next to Print. `wide` gives a dense sheet the whole window. */
export function SheetFrame({ sheet, actions, wide, children }: { sheet: SheetInfo; actions?: ReactNode; wide?: boolean; children: ReactNode }) {
  useLightPaper()
  return (
    <div className={css(pageFrameRaw, { rowGap: { base: '4', md: '4' }, pb: { base: '6', md: '4' }, _print: { display: 'block', p: '0' } }, wide && wideColumns)}>
      <Band className={cx(wide && css(wideColumns), css({ _print: { display: 'block' } }))}>
        <header className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', columnGap: '6', rowGap: '3', pt: '2', pb: '4', _print: { p: '0', pb: '2' } })}>
          <div className={css({ minW: '0' })}>
            <a href={routeHref({ section: 'sheets' })} className={css({ display: 'inline-flex', alignItems: 'center', minH: '44px', fontSize: 'sm', fontWeight: 'semibold', textDecoration: 'underline', textUnderlineOffset: '3px', _print: { display: 'none' }, _focusVisible: { outline: '3px solid', outlineColor: 'onFace', outlineOffset: '2px' } })}>All sheets</a>
            <h1 className={css({ fontSize: { base: '30px', md: '36px' }, lineHeight: '1.05', fontWeight: 'heavy', letterSpacing: '-0.03em', _print: { fontSize: '20px' } })}>{sheet.title}</h1>
            <p className={css({ mt: '1', fontSize: 'sm', lineHeight: '1.45', maxW: '62ch', _print: { display: 'none' } })}>{sheet.line}</p>
          </div>
          <div className={css({ display: 'flex', flexWrap: 'wrap', gap: '2.5', _print: { display: 'none' } })}>
            {actions}
            <button type="button" className={bandSecondary} onClick={() => window.print()}>Print</button>
          </div>
        </header>
      </Band>
      {children}
    </div>
  )
}
