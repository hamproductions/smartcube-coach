import { useEffect, useMemo, useState } from 'react'
import { css } from 'styled-system/css'
import { CoachingHistory } from './CoachingHistory'
import { SolveAnalysis } from '../solve/SolveAnalysis'
import { KindOfferCard, KindPicker } from '../solve/KindPicker'
import { useOfferForHistory } from '../solve/useKindOffer'
import { recentStages } from '../../domain/recentStages'
import { kindOf, ofKind, type SolveKind } from '../../domain/solveKind'
import { repositories, setPenalty } from '../../storage/database'
import { subscribeSolveSaved } from '../../device/recordCapture'
import { deepenImportedSolve } from '../../coaching/history/importHistory'
import { navigate, routeHref, useRoute } from '../../app/route'
import { Icon, IC } from '../ui/Icon'
import { pageFrameRaw } from '../ui/Page'
import type { SolveRecord, StageRecord } from '../../domain/models'

/** Kept while the app is open, because opening a solve and coming back builds this page anew. */
let lastShown: SolveKind = 'default'

function AllStats({ solves, stages, onOpenSolve }: { solves: SolveRecord[]; stages: StageRecord[]; onOpenSolve(id: string): void }) {
  const [kind, setKind] = useState(lastShown)
  const pick = (next: SolveKind) => { lastShown = next; setKind(next) }
  const shown = useMemo(() => ofKind(solves, stages, kind), [solves, stages, kind])
  const offered = useOfferForHistory(solves)
  const canPick = useMemo(() => solves.some((solve) => kindOf(solve) !== 'default'), [solves]) || kind !== 'default'
  return (
    <CoachingHistory
      key={kind}
      {...shown}
      isNormal={kind === 'default'}
      onOpenSolve={onOpenSolve}
      above={(canPick || offered) && (
        <>
          {canPick && <KindPicker kind={kind} onPick={pick} label="Show solves" />}
          {offered && <KindOfferCard asked={offered} isHistory />}
        </>
      )}
    />
  )
}

export function HistoryRoute() {
  const route = useRoute()
  const openId = route.section === 'stats' ? route.detail : undefined
  const [solves, setSolves] = useState<SolveRecord[]>()
  const [stages, setStages] = useState<StageRecord[]>([])
  const [reload, setReload] = useState(0)
  const [storageError, setStorageError] = useState<string>()

  useEffect(() => subscribeSolveSaved(() => setReload((count) => count + 1)), [])
  useEffect(() => {
    void Promise.all([repositories.solves.all(), repositories.stages.all()])
      .then(([allSolves, allStages]) => {
        setSolves(allSolves)
        setStages(allStages)
        setStorageError(undefined)
      })
      .catch((reason: unknown) => {
        setStorageError(reason instanceof Error ? reason.message : 'storage could not be opened')
        setSolves([])
      })
  }, [reload])

  const open = openId ? solves?.find((record) => record.id === openId) : undefined
  const history = useMemo(() => {
    if (!open || !solves) return []
    const same = ofKind(solves, stages, kindOf(open))
    return recentStages(same.solves, same.stages, open.endedAt)
  }, [open, solves, stages])
  useEffect(() => {
    if (!open) return
    let cancelled = false
    void deepenImportedSolve(open).then((fresh) => { if (fresh && !cancelled) setReload((count) => count + 1) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [open])

  if (!solves) {
    return (
      <div className={css({ flex: '1', display: 'grid', placeItems: 'center', color: 'inkVariant' })}>
        <h1 className={css({ srOnly: true })}>Stats</h1>
        <p role="status" className={css({ fontSize: 'md' })}>Reading your solves.</p>
      </div>
    )
  }

  if (storageError) {
    return (
      <div className={css(pageFrameRaw, { rowGap: '4' })}>
        <h1 className={css({ fontSize: { base: 'xl', md: '2xl' }, fontWeight: 'semibold' })}>Stats</h1>
        <p role="alert" className={css({ color: 'error' })}>Local storage is unavailable ({storageError}), so your solves could not be read. Nothing shown here is a real record. Close other tabs of this app and reload.</p>
      </div>
    )
  }

  if (openId) {
    return (
      <div className={css(pageFrameRaw, { position: 'relative', rowGap: { base: '4', md: '6' } })}>
        <h1 className={css({ srOnly: true })}>Solve breakdown</h1>
        <a href={routeHref({ section: 'stats' })} className={css({ display: 'inline-flex', alignItems: 'center', gap: '1', justifySelf: 'start', minH: '44px', color: 'ink', fontSize: 'md', fontWeight: 'semibold', textDecoration: 'none', _hover: { textDecoration: 'underline' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink' } })}>
          <Icon d={IC.back} size={14} /> Stats
        </a>
        {open ? (
          <SolveAnalysis
            solve={open}
            stages={stages.filter((stage) => stage.solveId === open.id).sort((left, right) => left.startEvent - right.startEvent)}
            history={history}
            onDeleted={() => { setReload((count) => count + 1); navigate({ section: 'stats' }) }}
            penalty={open.penalty === '+2' ? 'plus_two' : open.penalty === 'dnf' ? 'dnf' : 'none'}
            onPenalty={(next) => {
              const penalty = next === 'plus_two' ? '+2' : next === 'dnf' ? 'dnf' : 'none'
              void setPenalty(open.id, penalty).then(() => {
                setSolves((current) => current?.map((record) => record.id === open.id ? { ...record, penalty } as SolveRecord : record))
              })
            }}
          />
        ) : (
          <p className={css({ color: 'inkVariant' })}>That solve is not in your history. It may have been removed.</p>
        )}
      </div>
    )
  }

  return <AllStats solves={solves} stages={stages} onOpenSolve={(id) => navigate({ section: 'stats', detail: id })} />
}
