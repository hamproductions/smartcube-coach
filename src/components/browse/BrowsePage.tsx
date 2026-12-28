import type { ReactNode } from 'react'
import { css } from 'styled-system/css'
import { ReconstructEditor } from '../ReconstructEditor'
import { RecoStudy } from '../RecoStudy'
import { PageHeader, pageFrameRaw } from '../ui/Page'
import { BACK_TO_BROWSE, PLACES, type BrowsePlace } from './places'
import { CasePage } from './cases/CasePage'
import { CasesHome } from './cases/CasesHome'
import { SetPage } from './cases/SetPage'
import { readPlace } from './cases/library'
import { Front } from './front/Front'
import { GuideList } from './guides/GuideList'
import { GuidePage } from './guides/GuidePage'
import { MapsPage } from './maps/MapsPage'
import { StudyLibrary } from './SavedSolves'
import { WordsPage } from './words/WordsPage'

function View({ place, children }: { place: BrowsePlace; children: ReactNode }) {
  return (
    <div className={css(pageFrameRaw, { rowGap: { base: '4', md: '7' } })}>
      <PageHeader title={PLACES.find((entry) => entry.id === place)!.label} back={BACK_TO_BROWSE} />
      {children}
    </div>
  )
}

export function BrowsePage({ tab, item }: { tab?: string; item?: string }) {
  if (tab === 'guides') return item ? <GuidePage id={item} /> : <View place="guides"><GuideList /></View>
  if (tab === 'cases') {
    const place = readPlace(item)
    if (place) return <SetPage set={place.set} group={place.group} />
    if (item) return <CasePage id={item} />
    return <View place="cases"><CasesHome /></View>
  }
  if (tab === 'maps') return <View place="maps"><MapsPage item={item} /></View>
  if (tab === 'words') return <View place="words"><WordsPage id={item} /></View>
  if (tab === 'saved') return <View place="saved"><StudyLibrary /></View>
  if (tab === 'read') return <View place="read"><RecoStudy /></View>
  if (tab === 'reconstruct') return <View place="reconstruct"><ReconstructEditor /></View>
  return <Front item={tab === 'find' ? item : undefined} />
}
