import { useEffect, useState } from 'react'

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

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, '')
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

export function useRoute() {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash))
  useEffect(() => {
    const update = () => {
      setRoute(parseRoute(window.location.hash))
      const main = document.querySelector('main')
      if (main && typeof main.scrollTo === 'function') main.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return route
}
