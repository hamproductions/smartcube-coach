import { useEffect, useRef, type ReactNode } from 'react'
import { Later } from '../ui/Later'
import { hasDialogs, useOpener } from '../ui/Sheet'
import { css } from 'styled-system/css'

export function BreakdownDialog({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  useOpener()
  useEffect(() => {
    if (hasDialogs() && !dialog.current?.open) dialog.current?.showModal()
    close.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <dialog
      ref={dialog}
      open={!hasDialogs() || undefined}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClose={onClose}
      onClick={onClose}
      className={css({ position: 'fixed', inset: '0', w: 'full', h: 'full', maxW: 'none', maxH: 'none', m: '0', border: 'none', zIndex: '50', bg: 'scrim', color: 'ink', display: 'flex', justifyContent: 'center', p: { base: '0', lg: '6' }, _backdrop: { bg: 'transparent' } })}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className={css({ w: 'full', maxW: '1180px', display: 'flex', flexDirection: 'column', bg: 'surface', borderWidth: { base: '0', lg: '1px' }, borderColor: 'floating', borderRadius: { base: '0', lg: 'card' }, overflow: 'hidden' })}
      >
        <div className={css({ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '3', px: { base: '4', md: '6' }, py: '2', pt: { base: 'calc(env(safe-area-inset-top, 0px) + 8px)', lg: '2' }, borderBottomWidth: '1px', borderColor: 'floating' })}>
          <h2 className={css({ fontSize: 'md', fontWeight: 'semibold' })}>Solve breakdown</h2>
          <button
            ref={close}
            type="button"
            onClick={onClose}
            className={css({ px: '4', minH: '44px', borderRadius: 'control', borderWidth: '1px', borderColor: 'floating', bg: 'transparent', color: 'ink', cursor: 'pointer', fontSize: 'sm', _hover: { bg: 'floating' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' } })}
          >Close</button>
        </div>
        <div className={css({ flex: '1', minH: '0', overflowY: 'auto', px: { base: '4', md: '8' }, py: { base: '5', md: '8' } })}><Later>{children}</Later></div>
      </div>
    </dialog>
  )
}
