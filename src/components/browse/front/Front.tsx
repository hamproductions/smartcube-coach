import { useEffect, useMemo, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { parseRoute, routeHref } from '../../../app/route'
import { useCoachData } from '../../../coaching/useCoachData'
import type { Guide } from '../../../knowledge/types'
import { CasePicture } from '../../ui/CaseTag'
import { Face } from '../../ui/Face'
import { PageHeader, card, pageFrameRaw, sectionTitle, textInputRaw } from '../../ui/Page'
import { BrowseTabs } from '../BrowseTabs'
import { findCase } from '../cases/library'
import { GUIDES, TOPICS, guidesIn, topicOf } from '../content'
import { guideHref } from '../guides/GuidePage'
import { noPrint, plainList, quiet } from '../look'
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

const leadCard = css({
  display: 'grid', gridTemplateColumns: { base: 'minmax(0, 1fr)', sm: 'auto minmax(0, 1fr)' }, alignItems: 'center', columnGap: '6', rowGap: '4', p: { base: '5', md: '7' },
  bg: 'body', color: 'onBody', borderRadius: 'card', textDecoration: 'none', transition: 'background 120ms', _hover: { bg: 'key' },
  _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '3px' }
})

function LeadGuide() {
  const { data, error } = useCoachData()
  const ready = Boolean(data || error)
  const lead = useMemo(() => (ready ? pickLead(GUIDES, data) : undefined), [ready, data])
  if (!ready) return <p role="status" className={css({ display: 'grid', placeItems: 'center', minH: { base: '220px', sm: '170px' }, bg: 'body', color: 'onBodyDim', borderRadius: 'card', fontSize: 'md' })}>Choosing where to start.</p>
  if (!lead) return null
  const record = lead.caseId ? findCase(lead.caseId) : undefined
  return (
    <a href={guideHref(lead.guide.id)} className={leadCard}>
      {record ? <CasePicture record={record} size={96} /> : <Face stickers={topicOf(lead.guide).face} size={96} />}
      <span className={css({ display: 'flex', flexDirection: 'column', gap: '2', minW: '0' })}>
        <span className={css({ fontSize: 'sm', color: 'onBodyDim', lineHeight: '1.45' })}>{lead.why ?? 'A good place to start'}</span>
        <span className={css({ fontSize: { base: 'xl', md: '2xl' }, fontWeight: 'heavy', lineHeight: '1.1', letterSpacing: '-0.02em', textWrap: 'balance' })}>{lead.guide.title}</span>
        <span className={css({ fontSize: { base: 'sm', md: 'md' }, lineHeight: '1.5', maxW: '56ch' })}>{lead.guide.line}</span>
      </span>
    </a>
  )
}

const guideRow = css({
  display: 'flex', flexDirection: 'column', gap: '0.5', px: { base: '4', md: '5' }, py: '3', color: 'ink', textDecoration: 'none', borderRadius: 'sticker',
  _hover: { '& [data-title]': { textDecoration: 'underline', textDecorationThickness: '2px', textUnderlineOffset: '3px' } },
  _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' }
})

function Topic({ title, face, guides }: { title: string; face: string; guides: Guide[] }) {
  const id = `topic-${title.toLowerCase().replaceAll(' ', '-')}`
  return (
    <section aria-labelledby={id} className={css({ display: 'grid', gap: { base: '3', md: '6' }, gridTemplateColumns: { base: 'minmax(0, 1fr)', md: '200px minmax(0, 1fr)' }, alignItems: 'start' })}>
      <div className={css({ display: 'flex', alignItems: 'center', gap: '3' })}>
        <Face stickers={face} size={40} />
        <h2 id={id} className={sectionTitle}>{title}</h2>
      </div>
      <ul className={cx(card, css(plainList, { '& > li + li': { borderTopWidth: '1px', borderColor: 'floating' } }))}>
        {guides.map((guide) => (
          <li key={guide.id}>
            <a href={guideHref(guide.id)} className={guideRow}>
              <span data-title="" className={css({ fontSize: 'md', fontWeight: 'semibold', lineHeight: '1.35' })}>{guide.title}</span>
              <span className={css({ fontSize: 'sm', color: 'inkVariant', lineHeight: '1.45', maxW: '66ch' })}>{guide.line}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Front({ item }: { item?: string }) {
  const [query, search] = useQuery(item)
  const searching = tidy(query).length >= SHORTEST
  return (
    <div className={css(pageFrameRaw, { rowGap: { base: '7', md: '10' } })}>
      <PageHeader title="Browse" description="Look something up, or read about one part of the solve.">
        <label className={css(noPrint, { display: 'flex', flexDirection: 'column', gap: '1.5', pt: '2', maxW: '620px', fontSize: 'sm', fontWeight: 'semibold' })}>
          Search guides, words, sheets and cases
          <input
            type="search" value={query} onChange={(event) => search(event.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
            placeholder="T perm, look-ahead, or R U R' U'"
            className={css(textInputRaw, { minH: '56px', px: '4', borderColor: 'body', fontSize: 'md', fontWeight: 'normal', _focusVisible: { outlineColor: 'onFace', borderColor: 'body' } })}
          />
        </label>
      </PageHeader>
      <BrowseTabs active="guides" />
      {searching ? <Results query={query} /> : GUIDES.length ? (
        <>
          <LeadGuide />
          {TOPICS.map((topic) => ({ ...topic, guides: guidesIn(topic.id) })).filter((topic) => topic.guides.length).map((topic) => <Topic key={topic.id} title={topic.title} face={topic.face} guides={topic.guides} />)}
        </>
      ) : <p className={quiet}>No guide has been written yet. The cases and the search work.</p>}
    </div>
  )
}
