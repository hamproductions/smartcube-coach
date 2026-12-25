import type { ReactNode } from 'react'
import { css } from 'styled-system/css'
import { ReconstructEditor } from '../ReconstructEditor'
import { RecoStudy } from '../RecoStudy'
import { PageHeader, pageFrameRaw } from '../ui/Page'
import { BrowseTabs, type BrowseTab } from './BrowseTabs'
import { CasePage } from './cases/CasePage'
import { CasesHome } from './cases/CasesHome'
import { SetPage } from './cases/SetPage'
import { readPlace } from './cases/library'
import { Front } from './front/Front'
import { GuidePage } from './guides/GuidePage'
import { MapsPage } from './maps/MapsPage'
import { StudyLibrary } from './SavedSolves'
import { WordsPage } from './words/WordsPage'

function View({ tab, title, description, children }: { tab: BrowseTab; title: string; description: string; children: ReactNode }) {
  return (
    <div className={css(pageFrameRaw, { rowGap: { base: '6', md: '8' } })}>
      <PageHeader title={title} description={description} />
      <BrowseTabs active={tab} />
      {children}
    </div>
  )
}

export function BrowsePage({ tab, item }: { tab?: string; item?: string }) {
  if (tab === 'guides' && item) return <GuidePage id={item} />
  if (tab === 'cases') {
    const place = readPlace(item)
    if (place) return <SetPage set={place.set} group={place.group} />
    if (item) return <CasePage id={item} />
    return <View tab="cases" title="Cases" description="Every algorithm in the app, by its picture. Choose a set, then a case."><CasesHome /></View>
  }
  if (tab === 'maps') return <View tab="maps" title="Maps" description="How the cases of a set belong together, and how to find one from a glance."><MapsPage item={item} /></View>
  if (tab === 'words') return <View tab="words" title="Words" description="What cubers mean when they say it."><WordsPage id={item} /></View>
  if (tab === 'saved') return <View tab="saved" title="Saved solves" description="Solves you kept to read again."><StudyLibrary /></View>
  if (tab === 'read') return <View tab="read" title="Read a solve" description="Follow a solve move by move."><RecoStudy /></View>
  if (tab === 'reconstruct') return <View tab="reconstruct" title="Fix moves" description="Write a solve down, or correct one."><ReconstructEditor /></View>
  return <Front item={tab === 'find' ? item : undefined} />
}
