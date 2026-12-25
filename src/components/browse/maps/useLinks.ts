import { useCallback, useLayoutEffect, useRef, useState } from 'react'

export type Link = { id: string; from: string; to: string; colour: string; width: number }
type Drawn = Link & { path: string }

const TRUNK = 26

/** From side to side in a curve, or straight down a trunk when one stands under the other. */
function pathBetween(from: DOMRect, to: DOMRect, origin: DOMRect) {
  const beside = to.left >= from.right || to.right <= from.left
  if (!beside) {
    const x = to.left + TRUNK - origin.left
    return `M${x} ${from.bottom - TRUNK - origin.top} V${to.top + TRUNK - origin.top}`
  }
  const after = to.left >= from.right
  const [ax, bx] = [(after ? from.right : from.left) - origin.left, (after ? to.left : to.right) - origin.left]
  const [ay, by] = [from.top + from.height / 2 - origin.top, to.top + to.height / 2 - origin.top]
  const middle = (ax + bx) / 2
  return `M${ax} ${ay} C${middle} ${ay} ${middle} ${by} ${bx} ${by}`
}

/** Curves between elements that carry `data-node`, measured from where they really are. */
export function useLinks(links: Link[], ready: boolean) {
  const box = useRef<HTMLDivElement>(null)
  const [drawn, setDrawn] = useState<Drawn[]>([])
  const key = links.map((link) => `${link.id}${link.from}${link.to}`).join()

  const measure = useCallback(() => {
    const host = box.current
    if (!host) return
    const origin = host.getBoundingClientRect()
    const nodes = new Map([...host.querySelectorAll<HTMLElement>('[data-node]')].map((element) => [element.dataset.node!, element.getBoundingClientRect()]))
    setDrawn(links.flatMap((link) => {
      const from = nodes.get(link.from)
      const to = nodes.get(link.to)
      if (!from || !to || !to.width) return []
      return [{ ...link, path: pathBetween(from, to, origin) }]
    }))
  }, [key])

  useLayoutEffect(() => {
    if (!ready) return
    measure()
    const host = box.current
    if (!host || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(host)
    const page = document.getElementById('main')
    let waiting = 0
    const onScroll = () => { cancelAnimationFrame(waiting); waiting = requestAnimationFrame(measure) }
    page?.addEventListener('scroll', onScroll, { passive: true })
    return () => { observer.disconnect(); cancelAnimationFrame(waiting); page?.removeEventListener('scroll', onScroll) }
  }, [measure, ready])

  return { box, drawn }
}
