import { startTransition, useEffect, useState } from 'react'

export type Section = 'coach' | 'solve' | 'train' | 'stats' | 'sheets' | 'browse' | 'settings'
export type Route = { section: Section; detail?: string; item?: string }

const SECTIONS: Section[] = ['coach', 'solve', 'train', 'stats', 'sheets', 'browse', 'settings']

/** Addresses that were handed out before Study became part of Browse. */
const MOVED: Record<string, Route> = {
  study: { section: 'browse', detail: 'saved' },
  'study/saved': { section: 'browse', detail: 'saved' },
  'study/read': { section: 'browse', detail: 'read' },
  'study/reconstruct': { section: 'browse', detail: 'reconstruct' }
}

/** Someone with a cube came to solve, so the scramble is there at once. Everyone else is met by the coach. */
function firstPage(): Route {
  try {
    if (Object.keys(localStorage).some((key) => key.startsWith('smartcube-coach:cube-mac:') || key === 'smartcube-coach:last-cube')) return { section: 'solve' }
  } catch {
    return { section: 'coach' }
  }
  return { section: 'coach' }
}

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, '')
  if (!path) return firstPage()
  if (MOVED[path]) return MOVED[path]
  const [section, detail, item] = path.split('/')
  if (!SECTIONS.includes(section as Section)) return { section: 'coach' }
  return { section: section as Section, detail: detail || undefined, item: item || undefined }
}

export function routeHref(route: Route) {
  return `#/${[route.section, route.detail, route.detail && route.item].filter(Boolean).join('/')}`
}

/** The page about one case: its picture, its algorithms and what the solver's own solves say. */
export const caseHref = (caseId: string) => routeHref({ section: 'browse', detail: 'cases', item: caseId })

export function navigate(route: Route) {
  window.location.hash = routeHref(route)
}

function useAddress(follow: (change: () => void) => void) {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash))
  useEffect(() => {
    const update = () => follow(() => setRoute(parseRoute(window.location.hash)))
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [follow])
  return route
}

const atOnce = (change: () => void) => change()

/** The page on the screen. A new one is drawn behind the old one first, so the tap that asked for it is answered before that. */
export const useRoute = () => useAddress(startTransition)

/** Where the last tap leads, also while that page is still being drawn. */
export const useRouteNow = () => useAddress(atOnce)
