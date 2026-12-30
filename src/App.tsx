import { memo, useEffect, useLayoutEffect } from 'react'
import { followCatalogue } from './storage/followCatalogue'
import { repairSolveTimestamps } from './storage/repairTimestamps'
import { reanalyseStoredSolves } from './storage/reanalyseSolves'
import { announceSolveUpdated } from './device/recordCapture'
import type { SolveRecord } from './domain/models'
import { HistoryRoute } from './components/history/HistoryRoute'
import { SettingsHub } from './components/settings/SettingsHub'
import { BrowsePage } from './components/browse/BrowsePage'
import { SheetsPage } from './components/sheets/SheetsPage'
import { SolveRoute } from './components/solve/SolveRoute'
import { UnsavedSolves } from './components/solve/UnsavedSolves'
import { TRAINER_VIEWS } from './components/train/views'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { AppShell } from './components/shell/AppShell'
import { MorePage } from './components/train/MorePage'
import { useRemembered } from './components/train/cases/hooks'
import { CrossDrill } from './components/train/remote/CrossDrill'
import { HeldDrill } from './components/train/remote/HeldDrill'
import { PairsDrill } from './components/train/remote/PairsDrill'
import { FIRST_PRACTISED, PRACTISED_KEY } from './components/train/remote/usePractised'
import { RemoteTrainer } from './components/train/remote/RemoteTrainer'
import { TrainerPage } from './components/train/TrainerPage'
import { CASE_SETS } from './components/train/cases/catalogue'
import { trainerById } from './components/train/trainers'
import { PlanPage } from './components/train/plan/PlanPage'
import { CoachRoute } from './components/coach/CoachRoute'
import { CoachSessionStrip } from './coaching/session/CoachSessionStrip'
import { useKeepFocus } from './app/keepFocus'
import { paintFace } from './app/look'
import { useRoute, useRouteNow, type Route, type Section } from './app/route'
import { CubeConnectionProvider } from './device/CubeConnection'
import '@fontsource-variable/rubik/index.css'
import './panda.css'

function Trainer({ id }: { id: string }) {
  const View = TRAINER_VIEWS[id]
  return View ? <View /> : null
}

function LastPractised() {
  const [{ what, isHeld }, , ready] = useRemembered(PRACTISED_KEY, FIRST_PRACTISED)
  if (!ready) return null
  return what === 'cross' ? <CrossDrill /> : what === 'pairs' ? isHeld ? <HeldDrill /> : <PairsDrill /> : <RemoteTrainer />
}

function Train({ detail, item }: { detail?: string; item?: string }) {
  const trainer = trainerById(detail)
  if (detail === 'plan') return <PlanPage />
  if (detail === 'more') return <MorePage />
  if (detail === 'cross-plan') return <CrossDrill key={item} goal={item === 'pair' ? 'pair' : item === 'alone' ? 'cross' : undefined} />
  if (detail === 'pairs') return <PairsDrill />
  if (detail === 'held-still') return <HeldDrill />
  if (!detail) return <LastPractised />
  if (!trainer || trainer.kind === 'cases-now') return <RemoteTrainer key={`${detail}/${item}`} wanted={detail === 'f2l-cube' ? 'F2L' : CASE_SETS.find((set) => set === item)} isForYours={detail === 'yours'} isCovered={item === 'covered'} />
  return <TrainerPage trainer={trainer}><Trainer id={trainer.id} /></TrainerPage>
}

const NAMES: Record<Section, string> = { coach: 'Coach', solve: 'Solve', train: 'Train', stats: 'Stats', sheets: 'Sheets', browse: 'Browse', settings: 'Settings' }

const placeOf = (route: Route) => [route.section, route.detail, route.item].filter(Boolean).join('/')

/** A window of the settings lies over their page, so the page stays, with the row that opened it. */
const pageOf = (route: Route) => route.section === 'settings' ? route.section : placeOf(route)

const Page = memo(function Page({ route }: { route: Route }) {
  const page = pageOf(route)
  return (
    <>
      <UnsavedSolves />
      <CoachSessionStrip />
      <ErrorBoundary surface={page} key={page}>
        {route.section === 'coach' && <CoachRoute detail={route.detail} />}
        {route.section === 'solve' && <SolveRoute />}
        {route.section === 'stats' && <HistoryRoute />}
        {route.section === 'train' && <Train detail={route.detail} item={route.item} />}
        {route.section === 'sheets' && <SheetsPage id={route.detail} />}
        {route.section === 'browse' && <BrowsePage tab={route.detail} item={route.item} />}
        {route.section === 'settings' && <SettingsHub shown={route.detail} />}
      </ErrorBoundary>
    </>
  )
})

function Shell() {
  const asked = useRouteNow()
  const route = useRoute()
  const page = pageOf(route)

  useLayoutEffect(() => { document.getElementById('main')?.scrollTo?.({ top: 0 }) }, [page])
  // With the page and not with the tap: a new colour styles everything that is on the screen again, the large sheet that is about to go included.
  useLayoutEffect(() => { paintFace(route.section) }, [route.section])
  useEffect(() => { document.title = `${document.querySelector('#main h1')?.textContent || NAMES[route.section]} | Smart Cube Coach` }, [route])
  useKeepFocus()

  useEffect(() => { void repairSolveTimestamps().catch(() => undefined) }, [])
  useEffect(() => { void followCatalogue().catch(() => undefined) }, [])
  useEffect(() => {
    const tell = (done: SolveRecord[]) => { if (done.length) announceSolveUpdated(done[done.length - 1]) }
    void reanalyseStoredSolves(undefined, tell).then(tell)
      .catch(() => undefined)
  }, [])

  const asksForCube = route.section === 'solve' || (route.section === 'train' && (!route.detail || route.detail === 'yours' || trainerById(route.detail)?.kind === 'cases-now'))

  return (
    <AppShell active={asked.section} isOpening={placeOf(asked) !== placeOf(route)} focused={route.section === 'coach' && Boolean(route.detail)} asksForCube={asksForCube}>
      <Page route={route} />
    </AppShell>
  )
}

function App() {
  return (
    <CubeConnectionProvider>
      <Shell />
    </CubeConnectionProvider>
  )
}

export default App
