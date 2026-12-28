import { useEffect, type ReactNode } from 'react'
import { css, cx } from 'styled-system/css'
import { routeHref } from '../../app/route'
import type { SheetInfo } from '../../sheets/sheets'
import { Icon } from '../ui/Icon'
import { PageHeader, footKey, pageFrameRaw } from '../ui/Page'

const PRINTER = ['M7 9V3h10v6', 'M7 18H4v-7h16v7h-3', 'M7 15h10v6H7z']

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
      <PageHeader title={sheet.title} back={{ href: routeHref({ section: 'sheets' }), label: 'All sheets' }}>
        {actions}
        <button type="button" aria-label="Print" title="Print" className={cx(footKey, css({ px: '0', hideBelow: 'md' }))} onClick={() => window.print()}><Icon d={PRINTER} size={20} /></button>
      </PageHeader>
      {children}
      <button type="button" className={cx(footKey, css({ justifySelf: 'center', hideFrom: 'md', _print: { display: 'none' } }))} onClick={() => window.print()}>Print</button>
    </div>
  )
}
