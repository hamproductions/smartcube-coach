import { useMemo } from 'react'
import { css } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import { findLeaks, leakReason } from '../../../coaching/leaks'
import { useCoachData } from '../../../coaching/useCoachData'
import { CASE_SETS, type CaseSet } from '../../train/cases/catalogue'
import { CasePreview } from '../../ui/CasePreview'
import { Section } from '../../ui/Page'
import { linkCardRaw, plainList } from '../look'
import { CaseTiles, WhenSeen } from './CaseTiles'
import { SET_INFO, findCase, placeItem, setPicture, setSize } from './library'
import { useStored } from './useStored'

const COSTLY = 6

const ROUX: CaseSet[] = ['CMLL', 'L6E-EO', 'L6E-EOLR']
const PARTS: Array<{ title: string; sets: CaseSet[] }> = [
  { title: 'Most used', sets: ['F2L', 'OLL', 'PLL'] },
  { title: 'In two steps', sets: ['2-Look OLL', '2-Look PLL', 'OCLL'] },
  { title: 'After full OLL and PLL', sets: CASE_SETS.filter((set) => ['COLL', 'WVLS', 'OLLCP', 'VHLS', 'ZBLS', 'ZBLL'].includes(set)) },
  { title: 'For Roux', sets: ROUX }
]

function SetCard({ set }: { set: CaseSet }) {
  const info = SET_INFO[set]
  const picture = useMemo(() => setPicture(set), [set])
  return (
    <a href={routeHref({ section: 'browse', detail: 'cases', item: placeItem(set) })} className={css(linkCardRaw, { alignItems: 'center', gap: '4', p: '3.5', h: 'full' })}>
      <WhenSeen size={72}>{picture && <span aria-hidden><CasePreview setup={picture.setup} set={picture.set} size={72} /></span>}</WhenSeen>
      <span className={css({ display: 'flex', flexDirection: 'column', gap: '0.5', minW: '0' })}>
        <span className={css({ fontSize: 'lg', fontWeight: 'bold', lineHeight: '1.2' })}>{info.title}</span>
        <span className={css({ fontSize: 'sm', color: 'inkVariant', lineHeight: '1.4' })}>{info.line}</span>
        <span className={css({ fontSize: 'xs', color: 'inkVariant', fontVariantNumeric: 'tabular-nums' })}>{setSize(set)} cases</span>
      </span>
    </a>
  )
}

function Costly() {
  const { data } = useCoachData()
  const stored = useStored()
  const { records, notes } = useMemo(() => {
    const leaks = data ? findLeaks(data.solves, data.stages).slice(0, COSTLY) : []
    return {
      records: leaks.flatMap((leak) => findCase(leak.caseId, stored) ?? []),
      notes: new Map(leaks.map((leak) => { const reason = leakReason[leak.kind]('it'); return [leak.caseId, reason[0].toUpperCase() + reason.slice(1)] }))
    }
  }, [data, stored])
  if (!records.length) return null
  return (
    <Section id="costly-cases" title="Costing you the most" description="Counted from your own recorded solves.">
      <CaseTiles label="Cases that cost you the most" records={records} notes={notes} />
    </Section>
  )
}

export function CasesHome() {
  return (
    <>
      <Costly />
      {PARTS.map((part) => (
        <Section key={part.title} id={`sets-${part.title.toLowerCase().replaceAll(' ', '-')}`} title={part.title}>
          <ul className={css(plainList, { display: 'grid', gap: '3', gridTemplateColumns: { base: '1fr', md: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' } })}>
            {part.sets.map((set) => <li key={set}><SetCard set={set} /></li>)}
          </ul>
        </Section>
      ))}
    </>
  )
}
