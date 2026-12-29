import { css } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import { caseInWords, caseTitle } from '../../../domain/caseTitle'
import { defaultAlgorithms } from '../../../domain/training'
import { TRIGGER_ROWS, nameOf, type TriggerSheetRow } from '../../../sheets/skillTriggers'
import { CasePicture } from '../../ui/CaseTag'
import type { ColorScheme } from '../../ui/LastLayerDiagram'
import { Section } from '../../ui/Page'
import { SlotDiagram } from '../../ui/SlotDiagram'
import { SheetFrame } from '../SheetFrame'
import { DrillButton, focusRing, hint, sheetInfo, tileRaw, turns, useColourScheme } from './parts'

const records = new Map(defaultAlgorithms.map((record) => [record.id, record]))

function OtherWay({ label, moves }: { label: string; moves: string }) {
  const name = nameOf(moves)
  return (
    <div>
      <dt className={css({ fontSize: 'sm', color: 'inkVariant' })}>{label}</dt>
      <dd className={css({ m: '0' })}><span className={turns} style={{ fontSize: 19 }}>{moves}</span>{name && <span className={css({ display: 'block', fontSize: 'sm' })}>{name}</span>}</dd>
    </div>
  )
}

function CaseRow({ ids, named = false }: { ids: string[]; named?: boolean }) {
  if (!ids.length) return null
  return (
    <ul className={css({ listStyle: 'none', p: '0', m: '0', display: 'flex', flexWrap: 'wrap', gap: '2.5' })}>
      {ids.map((id) => {
        const record = records.get(id)
        return record && (
          <li key={id} className={css({ display: 'grid', gap: '1', justifyItems: 'center' })}>
            <CasePicture record={record} size={64} silent={named} label={caseInWords(record)} />
            {named && <span className={css({ fontSize: 'sm' })}>{caseTitle(record.name)}</span>}
          </li>
        )
      })}
    </ul>
  )
}

function TriggerCard({ row, scheme }: { row: TriggerSheetRow; scheme: ColorScheme }) {
  const { trigger, back, mirror, cases } = row
  const headingId = `trigger-${trigger.id}`
  const picture = { style: 'pair' as const, slot: 'FR' as const, scheme, size: 116 }
  return (
    <article aria-labelledby={headingId} className={css(tileRaw, { p: { base: '4', md: '5' }, display: 'flex', flexDirection: 'column', gap: '4' })}>
      <h3 id={headingId} className={css({ display: 'grid', gap: '1' })}>
        {trigger.name && <span className={css({ fontSize: 'md', fontWeight: 'semibold' })}>{trigger.name}</span>}
        <span className={turns} style={{ fontSize: 28, fontWeight: 700 }}>{trigger.moves}</span>
      </h3>
      <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '2' })}>
        <SlotDiagram {...picture} setup="" label="The front right pair in its slot" />
        <svg width="26" height="20" viewBox="0 0 26 20" aria-hidden className={css({ color: 'ink', flexShrink: '0' })}><path d="M2 10h20M15 3l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <SlotDiagram {...picture} setup={trigger.moves} label={`Where the pair is after ${trigger.moves}`} />
      </div>
      <dl className={css({ m: '0', display: 'flex', flexWrap: 'wrap', columnGap: '8', rowGap: '3' })}>
        <OtherWay label="Inverse" moves={back} />
        <OtherWay label="Mirrored" moves={mirror} />
      </dl>
      <div className={css({ display: 'grid', gap: '2' })}>
        <h4 className={css({ fontSize: 'sm', color: 'inkVariant' })}>Cases that use it</h4>
        <CaseRow ids={cases.filter((id) => id.startsWith('oll-'))} />
        <CaseRow ids={cases.filter((id) => id.startsWith('pll-'))} named />
      </div>
    </article>
  )
}

const grid = css({ display: 'grid', gap: '4', gridTemplateColumns: 'minmax(0, 1fr)', lg: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, _print: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, alignItems: 'start' })

export function TriggersSheet() {
  const scheme = useColourScheme()
  const cards = (wanted: (row: TriggerSheetRow) => boolean) => <div className={grid}>{TRIGGER_ROWS.filter(wanted).map((row) => <TriggerCard key={row.trigger.id} row={row} scheme={scheme} />)}</div>
  return (
    <SheetFrame sheet={sheetInfo('triggers')} actions={<DrillButton trainer="pacer">Open the turn pacer</DrillButton>}>
      <p className={hint}>Each trigger starts with the front right pair solved, and the second picture shows where the pair ends up. The cases are the OLLs and PLLs whose algorithm in this app uses the trigger.</p>
      <Section id="triggers-four" title="Four turns">{cards((row) => row.trigger.moves.split(' ').length === 4)}</Section>
      <Section
        id="triggers-three"
        title="Three turns"
        description={<a href={routeHref({ section: 'sheets', detail: 'inserts' })} className={css({ display: 'inline-flex', alignItems: 'center', minH: '44px', color: 'ink', fontWeight: 'semibold', textDecoration: 'underline', textUnderlineOffset: '3px' }, focusRing, { _print: { display: 'none' } })}>See which top pieces each one moves</a>}
      >
        {cards((row) => row.trigger.moves.split(' ').length === 3)}
      </Section>
    </SheetFrame>
  )
}
