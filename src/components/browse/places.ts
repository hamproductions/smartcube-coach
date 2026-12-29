import { routeHref } from '../../app/route'

export type BrowsePlace = 'guides' | 'maps' | 'cases' | 'words' | 'saved' | 'read' | 'reconstruct'

/** Everything there is to look up, each with a sign of nine stickers. */
export const PLACES: Array<{ id: BrowsePlace; label: string; face: string }> = [
  { id: 'guides', label: 'Guides', face: 'yyy...yyy' },
  { id: 'cases', label: 'Cases', face: '.y.yyy.yy' },
  { id: 'maps', label: 'Maps', face: '.g.gwg.g.' },
  { id: 'words', label: 'Words', face: 'w..ww.www' },
  { id: 'saved', label: 'Saved solves', face: 'o.o.o.o.o' },
  { id: 'read', label: 'Study a solve', face: 'b..bb.b..' },
  { id: 'reconstruct', label: 'Edit a reconstruction', face: 'r.r.r.rr.' }
]
export const placeHref = (id?: BrowsePlace) => routeHref({ section: 'browse', detail: id })
export const BACK_TO_BROWSE = { href: placeHref(), label: 'Browse' }
