import type { ReactNode } from 'react'
import { css } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import type { Guide } from '../../../knowledge/types'
import { sheetById } from '../../../sheets/sheets'
import { launchDrill } from '../../train/launch'
import { trainerById } from '../../train/trainers'
import { Face } from '../../ui/Face'
import { PageHeader, pageFrameRaw, primaryButton, secondaryButton } from '../../ui/Page'
import { GUIDES, guideAfter, guideById, topicOf } from '../content'
import { useStored } from '../cases/useStored'
import { bandLink, linkCardRaw, noPrint, plainList, quiet, textLinkRaw } from '../look'
import { Block } from './blocks'
import { LiveCubesProvider } from './liveCubes'

export const guideHref = (id: string) => routeHref({ section: 'browse', detail: 'guides', item: id })

const asideTitle = css({ fontSize: 'md', fontWeight: 'bold', lineHeight: '1.3' })

function Aside({ title, children }: { title: string; children: ReactNode }) {
  return <div className={css({ display: 'flex', flexDirection: 'column', gap: '2' })}><h2 className={asideTitle}>{title}</h2>{children}</div>
}

const linkRow = css(textLinkRaw, { fontSize: 'sm', lineHeight: '1.35', py: '1' })

function Around({ guide }: { guide: Guide }) {
  const sheets = (guide.sheets ?? []).flatMap((id) => sheetById(id) ?? [])
  const drills = (guide.drills ?? []).flatMap((drill) => { const trainer = trainerById(drill.trainer); return trainer ? [{ ...drill, info: trainer }] : [] })
  const related = (guide.related ?? []).flatMap((id) => guideById(id) ?? [])
  if (!sheets.length && !drills.length && !related.length) return null
  return (
    <aside aria-label="Around this guide" className={css(noPrint, { display: 'flex', flexDirection: 'column', gap: '7', position: { lg: 'sticky' }, top: { lg: '8' } })}>
      {drills.length > 0 && (
        <Aside title="Practise it">
          {drills.map((drill, index) => (
            <button key={`${drill.trainer}-${index}`} type="button" onClick={() => void launchDrill(drill.trainer, drill.preset)} className={css(linkCardRaw, { alignItems: 'center', gap: '3', p: '3', textAlign: 'left', cursor: 'pointer' })}>
              <Face stickers={drill.info.face} size={44} />
              <span className={css({ display: 'flex', flexDirection: 'column', gap: '0.5', minW: '0' })}>
                <span className={css({ fontWeight: 'semibold', lineHeight: '1.3' })}>{drill.info.name}</span>
                <span className={css({ fontSize: 'xs', color: 'inkVariant', lineHeight: '1.4' })}>{drill.info.purpose}</span>
              </span>
            </button>
          ))}
        </Aside>
      )}
      {sheets.length > 0 && (
        <Aside title="On one sheet">
          <ul className={css(plainList)}>{sheets.map((sheet) => <li key={sheet.id}><a href={routeHref({ section: 'sheets', detail: sheet.id })} className={linkRow}>{sheet.title}</a></li>)}</ul>
        </Aside>
      )}
      {related.length > 0 && (
        <Aside title="Goes with it">
          <ul className={css(plainList)}>{related.map((entry) => <li key={entry.id}><a href={guideHref(entry.id)} className={linkRow}>{entry.title}</a></li>)}</ul>
        </Aside>
      )}
    </aside>
  )
}

function KnownGuide({ guide }: { guide: Guide }) {
  const stored = useStored() ?? []
  const next = guideAfter(guide)
  return (
    <article className={css(pageFrameRaw, { rowGap: { base: '7', md: '10' } })}>
      <PageHeader title={guide.title} description={guide.line} back={<a href={routeHref({ section: 'browse' })} className={bandLink}>All guides</a>} />
      <div className={css({ display: 'grid', columnGap: '14', rowGap: '10', gridTemplateColumns: { base: 'minmax(0, 1fr)', lg: 'minmax(0, 620px) minmax(0, 1fr)' }, alignItems: 'start' })}>
        <LiveCubesProvider>
          <div className={css({ display: 'flex', flexDirection: 'column', gap: { base: '7', md: '9' }, minW: '0', maxW: '620px' })}>
            {guide.blocks.map((block, index) => <Block key={index} block={block} stored={stored} />)}
          </div>
        </LiveCubesProvider>
        <Around guide={guide} />
      </div>
      <footer className={css({ display: 'flex', flexDirection: 'column', gap: '7', maxW: '620px' })}>
        {next && (
          <a href={guideHref(next.id)} className={css(linkCardRaw, noPrint, { alignItems: 'center', gap: '4', p: '4' })}>
            <Face stickers={topicOf(next).face} size={56} />
            <span className={css({ display: 'flex', flexDirection: 'column', gap: '0.5', minW: '0' })}>
              <span className={css({ fontSize: 'sm', color: 'inkVariant' })}>{next.topic === guide.topic ? 'Next' : `Next, ${topicOf(next).title}`}</span>
              <span className={css({ fontSize: 'lg', fontWeight: 'bold', lineHeight: '1.25' })}>{next.title}</span>
            </span>
          </a>
        )}
        {guide.sources.length > 0 && (
          <section className={css({ display: 'flex', flexDirection: 'column', gap: '1' })}>
            <h2 className={asideTitle}>Where this comes from</h2>
            <ul className={css(plainList)}>
              {guide.sources.map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer" className={linkRow}>{source.title}<span className={css({ srOnly: true })}> (opens in a new tab)</span></a></li>)}
            </ul>
          </section>
        )}
      </footer>
    </article>
  )
}

export function GuidePage({ id }: { id: string }) {
  const guide = guideById(id)
  if (guide) return <KnownGuide key={guide.id} guide={guide} />
  return (
    <div className={css(pageFrameRaw, { rowGap: '6' })}>
      <PageHeader title="No such guide" description="The address does not match any guide in this app." back={<a href={routeHref({ section: 'browse' })} className={bandLink}>All guides</a>} />
      <p className={quiet}>{GUIDES.length ? `There are ${GUIDES.length} guides. Search them, or pick one by topic.` : 'No guide has been written yet.'}</p>
      <p><a href={routeHref({ section: 'browse' })} className={GUIDES.length ? primaryButton : secondaryButton}>See all guides</a></p>
    </div>
  )
}
