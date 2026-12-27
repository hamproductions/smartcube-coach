import { useEffect } from 'react'
import { repairSolveTimestamps } from './storage/repairTimestamps'
import { reanalyseStoredSolves } from './storage/reanalyseSolves'
import { announceSolveUpdated } from './device/recordCapture'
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
import { RemoteTrainer } from './components/train/remote/RemoteTrainer'
import { TrainerPage } from './components/train/TrainerPage'
import { CASE_SETS } from './components/train/cases/catalogue'
import { trainerById } from './components/train/trainers'
import { PlanPage } from './components/train/plan/PlanPage'
import { CoachRoute } from './components/coach/CoachRoute'
import { CoachSessionStrip } from './coaching/session/CoachSessionStrip'
import { navigate, useRoute } from './app/route'
import { CubeConnectionProvider } from './device/CubeConnection'
import '@fontsource-variable/rubik/index.css'
import './panda.css'

function Trainer({ id }: { id: string }) {
  const View = TRAINER_VIEWS[id]
  return View ? <View /> : null
}

function Train({ detail, item }: { detail?: string; item?: string }) {
  const trainer = trainerById(detail)
  if (detail === 'plan') return <PlanPage />
  if (detail === 'more') return <MorePage />
  if (!trainer || trainer.kind === 'cases-now') return <RemoteTrainer key={`${detail}/${item}`} wanted={detail === 'f2l-cube' ? 'F2L' : CASE_SETS.find((set) => set === item)} />
  return <TrainerPage trainer={trainer}><Trainer id={trainer.id} /></TrainerPage>
}

function Shell() {
  const route = useRoute()

  useEffect(() => { void repairSolveTimestamps().catch(() => undefined) }, [])
  useEffect(() => {
    void reanalyseStoredSolves()
      .then((updated) => { for (const solve of updated) announceSolveUpdated(solve) })
      .catch(() => undefined)
  }, [])

  const trainer = route.section === 'train' ? trainerById(route.detail) : undefined
  const isCaseOnScreen = route.section === 'train' && (route.detail === undefined || trainer?.kind === 'cases-now')
  const place = [route.section, route.detail, route.item].filter(Boolean).join('/')

  return (
    <AppShell active={route.section} focused={route.section === 'coach' && Boolean(route.detail)} deep={Boolean(trainer) && !isCaseOnScreen} caseOnScreen={isCaseOnScreen}>
      <UnsavedSolves />
      <CoachSessionStrip />
      <ErrorBoundary surface={place} key={place}>
        {route.section === 'coach' && <CoachRoute detail={route.detail} />}
        {route.section === 'solve' && <SolveRoute onOpenStatistics={() => navigate({ section: 'stats' })} />}
        {route.section === 'stats' && <HistoryRoute />}
        {route.section === 'train' && <Train detail={route.detail} item={route.item} />}
        {route.section === 'sheets' && <SheetsPage id={route.detail} />}
        {route.section === 'browse' && <BrowsePage tab={route.detail} item={route.item} />}
        {route.section === 'settings' && <SettingsHub />}
      </ErrorBoundary>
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
