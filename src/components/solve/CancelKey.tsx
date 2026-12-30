import { useEffect, useRef } from 'react'
import { css } from 'styled-system/css'
import { isWindowOpen } from '../../app/windows'

const MARK = 'data-cancel'
/** A finger anywhere stops the timer that runs by hand, except here. */
export const isOnCancel = (target: EventTarget | null) => target instanceof Element && target.closest(`[${MARK}]`) !== null

/** The way out of an inspection or a solve. It is there as long as they are, and Escape does the same unless it closes something that lies over the page. */
export function CancelKey({ onCancel }: { onCancel: () => void }) {
  const run = useRef(onCancel)
  run.current = onCancel
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.repeat || event.defaultPrevented) return
      if (isWindowOpen()) return
      event.preventDefault()
      run.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <button type="button" {...{ [MARK]: '' }} onClick={onCancel} className={css({ minH: '44px', px: '7', borderRadius: 'control', bg: 'key', color: 'onBody', fontSize: 'md', fontWeight: 'semibold', cursor: 'pointer', touchAction: 'manipulation', _hover: { bg: '#3a3e46' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' } })}>Cancel</button>
  )
}
