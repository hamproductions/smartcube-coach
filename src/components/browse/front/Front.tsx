import { useEffect, useMemo, useState } from 'react'
import { css } from 'styled-system/css'
import { parseRoute, routeHref } from '../../../app/route'
import { useCoachData } from '../../../coaching/useCoachData'
import { Face } from '../../ui/Face'
import { footKey, textInputRaw } from '../../ui/Page'
import { PLACES, placeHref } from '../places'
import { GUIDES } from '../content'
import { guideHref } from '../guides/GuidePage'
import { noPrint, plainList } from '../look'
import { SHORTEST, tidy } from '../search'
import { Results } from './Results'
import { pickLead } from './lead'

const FIND = 'find'

function readQuery(item: string | undefined) {
  try { return item ? decodeURIComponent(item) : '' } catch { return '' }
}

const queryInAddress = () => { const route = parseRoute(window.location.hash); return route.section === 'browse' && route.detail === FIND ? readQuery(route.item) : '' }

/** The search is kept in the address, so going back from a result finds it again. */
function useQuery(item: string | undefined) {
  const [query, setQuery] = useState(() => readQuery(item))
  useEffect(() => {
    const onMove = () => setQuery(queryInAddress())
    window.addEventListener('hashchange', onMove)
    return () => window.removeEventListener('hashchange', onMove)
  }, [])
  const search = (next: string) => {
    setQuery(next)
    window.history.replaceState(window.history.state, '', routeHref(next.trim() ? { section: 'browse', detail: FIND, item: encodeURIComponent(next) } : { section: 'browse' }))
  }
  return [query, search] as const
}

/** One guide that fits what the solver's own solves say. */
function LeadGuide() {
  const { data, error } = useCoachData()
  const lead = useMemo(() => (data || error ? pickLead(GUIDES, data) : undefined), [data, error])
  return lead ? <a href={guideHref(lead.guide.id)} className={footKey}>{lead.why ? 'For you' : 'Start here'}: {lead.guide.title}</a> : null
}

const tile = css({
  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '3', minH: { base: '112px', md: '160px' }, p: '3', bg: 'container', borderRadius: 'card', color: 'ink', textAlign: 'center', textDecoration: 'none',
  fontSize: 'md', lineHeight: '1.15', fontWeight: 'bold', _hover: { bg: 'floating' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' }
})

export function Front({ item }: { item?: string }) {
  const [query, search] = useQuery(item)
  const searching = tidy(query).length >= SHORTEST
  return (
    <div className={css({ flex: '1', w: 'full', maxW: '60rem', mx: 'auto', px: { base: '4', md: '8' }, pt: { base: '4', md: '8' }, pb: '1', display: 'flex', flexDirection: 'column', gap: { base: '5', md: '8' } })}>
      <h1 className={css({ srOnly: true })}>Browse</h1>
      <input
        type="search" aria-label="Search guides, words, sheets and cases" value={query} onChange={(event) => search(event.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
        placeholder="T perm, look-ahead, or R U R' U'"
        className={css(textInputRaw, noPrint, { minH: '60px', px: '5', borderColor: 'transparent', borderRadius: 'card', fontSize: 'md' })}
      />
      {searching ? <Results query={query} /> : (
        <>
          <ul className={css(plainList, { my: 'auto', display: 'grid', gap: { base: '2', md: '4' }, gridTemplateColumns: { base: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' } })}>
            {PLACES.map((place) => <li key={place.id} className={css({ display: 'grid', _last: { gridColumn: { base: '1 / -1', md: 'auto' } } })}><a href={placeHref(place.id)} className={tile}><Face stickers={place.face} size={48} />{place.label}</a></li>)}
          </ul>
          <div className={css({ minH: '44px', display: 'grid', placeItems: 'center' })}><LeadGuide /></div>
        </>
      )}
    </div>
  )
}
