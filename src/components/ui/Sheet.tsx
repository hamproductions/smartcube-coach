import { useEffect, useRef, useState, type ReactNode } from 'react'
import { css } from 'styled-system/css'
import { Icon } from './Icon'

export const hasDialogs = () => typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function'

/** Closing a window by leaving it out of the page does not hand the keyboard back by itself. */
export function useOpener() {
  const [opener] = useState(() => document.activeElement)
  useEffect(() => () => { if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true }) }, [opener])
}

/** What a page keeps behind one tap: from below on a phone, at the side on anything wider. */
export function Sheet({ label, title, side = 'right', isBlack = false, onClose, children }: { label: string; title?: ReactNode; side?: 'left' | 'right'; isBlack?: boolean; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useOpener()
  useEffect(() => { if (hasDialogs() && !dialog.current?.open) dialog.current?.showModal() }, [])
  return (
    <dialog
      ref={dialog}
      open={!hasDialogs() || undefined}
      aria-label={label}
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className={css({
        position: 'fixed', inset: '0', top: { base: 'auto', md: '0' }, w: { base: 'full', md: '26rem' }, maxW: 'none', h: { base: 'auto', md: 'full' }, maxH: { base: '88dvh', md: 'none' }, m: '0', p: '0', border: 'none',
        borderTopRadius: { base: 'card', md: '0' }, _backdrop: { bg: 'scrim' }
      }, side === 'left' ? { left: { md: '92px' }, right: { md: 'auto' }, top: { md: 'auto' }, h: { md: 'auto' }, w: { md: '20rem' }, borderRadius: { md: 'card' }, mb: { md: '3' }, ml: { md: '2' } } : { left: { md: 'auto' } }, isBlack ? { bg: 'body', color: 'onBody' } : { bg: 'surface', color: 'ink' })}
    >
      <div className={css({ display: 'flex', flexDirection: 'column', h: 'full', maxH: 'inherit' })}>
        <header className={css({ flexShrink: '0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '3', pl: '5', pr: '2', pt: { base: '2', md: side === 'left' ? '2' : 'calc(env(safe-area-inset-top, 0px) + 8px)' } })}>
          <h2 className={css({ fontSize: 'lg', fontWeight: 'bold', letterSpacing: '-0.02em' })}>{title ?? label}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className={css({ w: '11', h: '11', display: 'grid', placeItems: 'center', borderRadius: 'control', cursor: 'pointer', color: isBlack ? 'onBodyDim' : 'inkVariant', _focusVisible: { outline: '3px solid', outlineColor: 'currentColor', outlineOffset: '-3px' } })}><Icon d="M6 6l12 12M18 6L6 18" size={20} strokeWidth={2.4} /></button>
        </header>
        <div className={css({ flex: '1', minH: '0', overflowY: 'auto', overscrollBehavior: 'contain', px: '5', pt: '2', pb: 'calc(env(safe-area-inset-bottom, 0px) + 20px)', display: 'flex', flexDirection: 'column', gap: '5' })}>{children}</div>
      </div>
    </dialog>
  )
}
