import { useEffect } from 'react'

const above = (element: Element) => {
  const all: HTMLElement[] = []
  for (let next = element.parentElement; next && next !== document.body; next = next.parentElement) all.push(next)
  return all
}

/** A control that leaves the screen would take the keyboard with it. What it stood in gets the focus then, so that Tab and a screen reader go on from there. */
export function useKeepFocus() {
  useEffect(() => {
    let around: HTMLElement[] = []
    let last: EventTarget | null = null
    const onFocus = ({ target }: FocusEvent) => {
      last = target
      around = target instanceof Element ? above(target) : []
    }
    const watch = new MutationObserver(() => {
      if (!(last instanceof Element) || last.isConnected || document.activeElement !== document.body) return
      const nearest = around.find((element) => element.isConnected)
      if (!nearest) return
      const next = nearest.querySelector<HTMLElement>('main') ?? nearest
      if (!next.hasAttribute('tabindex')) {
        next.tabIndex = -1
        next.style.outline = 'none'
      }
      next.focus({ preventScroll: true })
    })
    document.addEventListener('focusin', onFocus)
    watch.observe(document.body, { childList: true, subtree: true })
    return () => {
      document.removeEventListener('focusin', onFocus)
      watch.disconnect()
    }
  }, [])
}
