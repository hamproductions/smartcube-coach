import { useEffect, useMemo, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import { useYours } from '../../../coaching/useYours'
import { caseInWords } from '../../../domain/caseTitle'
import type { AlgorithmRecord } from '../../../domain/models'
import { caseSubset } from '../../../domain/training'
import { chunks } from '../../../domain/triggers'
import { sameTurns as sameForTheHands } from '../../../sheets/algorithmTurns'
import { sheetById } from '../../../sheets/sheets'
import { launchDrill } from '../../train/launch'
import { usePuzzle } from '../../train/cases/hooks'
import { AlgText } from '../../ui/AlgText'
import { CasePicture } from '../../ui/CaseTag'
import { Filmstrip } from '../../ui/Filmstrip'
import { Band, PageHeader, Section, bandTitle, card, pageFrameRaw, primaryButton, secondaryButton, secondaryRaw } from '../../ui/Page'
import { TurnPlayer } from '../guides/TurnPlayer'
import { bandLink, noPrint, plainList, quiet, textLink } from '../look'
import { otherAlgorithms, sameTurns } from './alternatives'
import { CaseTiles } from './CaseTiles'
import { SET_INFO, caseHeading, findCase, groupsIn, homeSet, near, placeItem, placeTitle } from './library'
import { useStored } from './useStored'

function drill(record: AlgorithmRecord) {
  const set = homeSet(record) ?? record.set
  void launchDrill('cases', { kind: 'cases', set: set as AlgorithmRecord['set'], mode: 'Drill', ids: [record.id] })
}

function Triggers({ alg }: { alg: string }) {
  const named = [...new Map(chunks(alg).flatMap((chunk) => (chunk.trigger?.name ? [[chunk.trigger.moves, chunk.trigger.name] as const] : [])))]
  if (!named.length) return null
  return (
    <ul aria-label="Runs in it" className={css(plainList, { display: 'flex', flexWrap: 'wrap', columnGap: '5', rowGap: '1', fontSize: 'sm', color: 'inkVariant' })}>
      {named.map(([moves, name]) => <li key={moves}><span className={css({ fontWeight: 'semibold', color: 'ink' })}>{moves}</span> {name.toLowerCase()}</li>)}
    </ul>
  )
}

/** Sets that also move the top pieces home, so their side colours are the point. */
const PLACES_THE_TOP: Array<AlgorithmRecord['set']> = ['PLL', 'COLL', 'CMLL', 'ZBLL', 'OLLCP', 'L6E-EO', 'L6E-EOLR']

type Choice = { alg: string; title: string }

function Algorithms({ choices, playing, onPlay }: { choices: Choice[]; playing: string; onPlay: (alg: string) => void }) {
  return (
    <ul aria-label="Algorithms" className={cx(card, css(plainList, { overflow: 'hidden' }))}>
      {choices.map(({ alg, title }) => (
        <li key={alg} className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '3', p: '4', borderTopWidth: '1px', borderColor: 'floating', _first: { borderTopWidth: '0' } })}>
          <div className={css({ display: 'flex', flexDirection: 'column', gap: '1.5', minW: '0', flex: '1 1 240px' })}>
            <span className={css({ fontSize: 'sm', color: 'inkVariant' })}>{title}</span>
            <AlgText alg={alg} size="20px" />
            <Triggers alg={alg} />
          </div>
          {choices.length > 1 && (
            <button type="button" aria-pressed={playing === alg} aria-label={`Show on the cube: ${alg}`} onClick={() => onPlay(alg)} className={css(secondaryRaw, noPrint, { _pressed: { bg: 'body', borderColor: 'body', color: 'onBody' } })}>
              {playing === alg ? 'On the cube' : 'Show on the cube'}
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}

function KnownCase({ record, stored }: { record: AlgorithmRecord; stored: AlgorithmRecord[] }) {
  const puzzle = usePuzzle()
  const asked = useMemo(() => [record], [record])
  const yours = useYours(asked)
  const [others, setOthers] = useState<string[]>([])
  const [chosen, setChosen] = useState<string>()

  useEffect(() => {
    if (!puzzle) return
    let cancelled = false
    void otherAlgorithms(puzzle, record).then((found) => { if (!cancelled) setOthers(found) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [puzzle, record])

  const own = yours.own(record.id)
  const reason = yours.reason(record.id)
  const ownIsShown = own !== undefined && sameForTheHands(own, record.algorithm)
  const listed: Choice = { alg: record.algorithm, title: ownIsShown ? 'The one you turn in your solves' : own ? 'From the catalogue' : 'Algorithm' }
  const spare = others.filter((alg) => !own || sameTurns(alg) !== sameTurns(own)).map((alg): Choice => ({ alg, title: 'Same picture, other turns' }))
  const choices: Choice[] = [...(own && !ownIsShown ? [{ alg: own, title: 'Yours, read from your solves' }] : []), listed, ...spare]
  const playing = chosen ?? choices[0].alg

  const set = homeSet(record)
  const info = set && SET_INFO[set]
  const groups = useMemo(() => (set ? groupsIn(set, stored) : []), [set, stored])
  const subset = caseSubset(record)
  const group = groups.find((entry) => entry.subset === subset)
  const neighbours = group ? near(group.records, record.id) : []
  const heading = caseHeading(record)
  const places = PLACES_THE_TOP.includes(record.set)
  const place = set && placeTitle(set, subset)
  const placeHref = set && routeHref({ section: 'browse', detail: 'cases', item: placeItem(set, group && groups.length > 1 ? group.id : undefined) })
  const sheets = (info?.sheets ?? []).flatMap((id) => sheetById(id) ?? [])

  return (
    <div className={css(pageFrameRaw, { rowGap: { base: '6', md: '10' } })}>
      <Band>
        <header className={css({ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: '4', alignItems: 'center', pt: { base: '3', md: '6' }, pb: { base: '5', md: '8' } })}>
          <div className={css({ display: 'flex', flexDirection: 'column', gap: '2', minW: '0' })}>
            {placeHref && <a href={placeHref} className={bandLink}>All of {place}</a>}
            <h1 className={cx(bandTitle, css({ overflowWrap: 'anywhere' }))}>{heading}</h1>
            {info && <p className={css({ fontSize: { base: 'sm', md: 'md' }, lineHeight: '1.45', maxW: '48ch' })}>{info.line}</p>}
          </div>
          <div className={css({ bg: 'body', borderRadius: 'card', p: { base: '2', md: '4' }, '& svg': { w: { base: '104px', md: '196px' }, h: 'auto' } })}><CasePicture record={record} size={196} label={caseInWords(record)} /></div>
        </header>
      </Band>
      <div className={css({ display: 'grid', gap: { base: '6', lg: '10' }, gridTemplateColumns: { base: 'minmax(0, 1fr)', lg: 'minmax(0, 340px) minmax(0, 1fr)' }, alignItems: 'start' })}>
        <section aria-label="On the cube" className={cx(card, css({ p: '4' }))}>
          <TurnPlayer setup={record.setup} moves={playing} name={heading} ready />
        </section>
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '5', minW: '0' })}>
          {reason && <p className={css({ fontSize: { base: 'md', md: 'lg' }, fontWeight: 'semibold', lineHeight: '1.4', maxW: '40ch' })}>In your solves, {reason}.</p>}
          <Algorithms choices={choices} playing={playing} onPlay={setChosen} />
          <div className={css(noPrint, { display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: '5', rowGap: '2' })}>
            <button type="button" onClick={() => drill(record)} className={primaryButton}>Drill this case</button>
            {sheets.map((sheet) => <a key={sheet.id} href={routeHref({ section: 'sheets', detail: sheet.id })} className={textLink}>Sheet: {sheet.title}</a>)}
          </div>
        </div>
      </div>
      <Section id="steps" title="Picture it" description={`The cube after each motion of the hands, and what each finger does. ${places ? 'The two lower layers are dark while they are solved, so you see what comes out and when it is back.' : 'Yellow marks the top pieces. Any other colour has left its place.'}`}>
        <Filmstrip setup={record.setup} algorithm={playing} slot={record.set === 'F2L' ? record.orientations[0] : undefined} sides={places} />
        <p className={quiet}>The finger tricks are one good way, not the only one. They come from <a href="https://trangium.github.io/MovecountCoefficient/" className={css({ color: 'ink', textDecoration: 'underline', textUnderlineOffset: '3px' })}>trangium's hand model</a>, which picks the lightest way through an algorithm.</p>
      </Section>
      {neighbours.length > 0 && (
        <Section id="near" title="Others in this group" action={group && placeHref && group.records.length > neighbours.length + 1 ? <a href={placeHref} className={textLink}>All {group.records.length}</a> : undefined}>
          <CaseTiles label="Others in this group" records={neighbours} />
        </Section>
      )}
    </div>
  )
}

export function CasePage({ id }: { id: string }) {
  const stored = useStored()
  const record = useMemo(() => findCase(id, stored ?? []), [id, stored])
  if (record) return <KnownCase record={record} stored={stored ?? []} />
  if (!stored) return <p role="status" className={css({ m: 'auto', fontSize: 'xl', fontWeight: 'bold' })}>Looking for this case.</p>
  return (
    <div className={css(pageFrameRaw, { rowGap: '6' })}>
      <PageHeader title="No such case" description="The address does not match any case in this app." back={<a href={routeHref({ section: 'browse', detail: 'cases' })} className={bandLink}>All sets</a>} />
      <p className={quiet}>It may have been typed wrong, or it was a case you added in another browser.</p>
      <p><a href={routeHref({ section: 'browse' })} className={secondaryButton}>Search for it</a></p>
    </div>
  )
}
