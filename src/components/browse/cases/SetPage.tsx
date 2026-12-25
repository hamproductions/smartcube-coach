import { useMemo } from 'react'
import { css } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import type { CaseSet } from '../../train/cases/catalogue'
import { CasePicture } from '../../ui/CaseTag'
import { CasePreview } from '../../ui/CasePreview'
import { PageHeader, Section, pageFrameRaw, secondaryButton } from '../../ui/Page'
import { bandLink, linkCardRaw, noPrint, quiet } from '../look'
import { CaseTiles, WhenSeen, tileGrid } from './CaseTiles'
import { GROUP_STYLE, SET_INFO, groupsIn, opensByGroup, placeItem, placeTitle, type CaseGroup } from './library'
import { useStored } from './useStored'

const placeHref = (set: CaseSet, group?: string) => routeHref({ section: 'browse', detail: 'cases', item: placeItem(set, group) })

function GroupPicture({ set, group, size }: { set: CaseSet; group: CaseGroup; size: number }) {
  const { pictured } = group
  const style = GROUP_STYLE[set]
  if (!style) return <CasePicture record={pictured} size={size} silent />
  return <span aria-hidden><CasePreview setup={pictured.setup} set={pictured.set} style={style} size={size} /></span>
}

const spoken = (group: CaseGroup) => `${group.title || `Group of ${group.records[0].algorithm}`}, ${group.records.length} cases`

function Groups({ set, groups }: { set: CaseSet; groups: CaseGroup[] }) {
  return (
    <Section id="groups" title="Choose a group" description={GROUP_STYLE[set] ? 'Every case in a group shares what its picture shows here.' : 'One group for each slot the pair goes into.'}>
      <ul className={tileGrid}>
        {groups.map((group) => (
          <li key={group.id} className={css({ display: 'grid' })}>
            <a href={placeHref(set, group.id)} aria-label={spoken(group)} className={css(linkCardRaw, { flexDirection: 'column', alignItems: 'center', gap: '1.5', px: '1.5', py: '2.5' })}>
              <WhenSeen size={84}><GroupPicture set={set} group={group} size={84} /></WhenSeen>
              {group.title && <span className={css({ fontSize: 'xs', fontWeight: 'semibold', lineHeight: '1.2', textAlign: 'center' })}>{group.title}</span>}
              <span className={css({ fontSize: 'xs', color: 'inkVariant' })}>{group.records.length} cases</span>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  )
}

export function SetPage({ set, group: wanted }: { set: CaseSet; group?: string }) {
  const stored = useStored()
  const groups = useMemo(() => groupsIn(set, stored), [set, stored])
  const info = SET_INFO[set]
  const byGroup = opensByGroup(set)
  const index = groups.findIndex((entry) => entry.id === wanted)
  const group = groups[index]
  const count = groups.reduce((sum, entry) => sum + entry.records.length, 0)
  const back = group
    ? <a href={placeHref(set)} className={bandLink}>All of {info.title}</a>
    : <a href={routeHref({ section: 'browse', detail: 'cases' })} className={bandLink}>All sets</a>
  return (
    <div className={css(pageFrameRaw, { rowGap: { base: '6', md: '8' } })}>
      <PageHeader title={group ? placeTitle(set, group.subset) : info.title} description={`${info.line} ${group ? `${group.records.length} of ${count}` : count} cases.`} back={back} />
      {wanted && !group && <p className={quiet}>That group is not part of {info.title}. Here is the whole set.</p>}
      {group ? (
        <>
          <CaseTiles label={spoken(group)} records={group.records} />
          <nav aria-label="Other groups" className={css(noPrint, { display: 'flex', flexWrap: 'wrap', gap: '2.5' })}>
            {groups[index - 1] && <a href={placeHref(set, groups[index - 1].id)} aria-label={`Previous group: ${spoken(groups[index - 1])}`} className={secondaryButton}><GroupPicture set={set} group={groups[index - 1]} size={36} />Previous group</a>}
            {groups[index + 1] && <a href={placeHref(set, groups[index + 1].id)} aria-label={`Next group: ${spoken(groups[index + 1])}`} className={secondaryButton}><GroupPicture set={set} group={groups[index + 1]} size={36} />Next group</a>}
          </nav>
        </>
      ) : byGroup ? <Groups set={set} groups={groups} /> : groups.map((entry) => entry.title && groups.length > 1
        ? <Section key={entry.id} id={`group-${entry.id}`} title={entry.title}><CaseTiles label={spoken(entry)} records={entry.records} /></Section>
        : <CaseTiles key={entry.id} label={spoken(entry)} records={entry.records} />)}
    </div>
  )
}
