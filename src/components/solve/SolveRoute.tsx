import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAside, useStepAside } from '../../app/stepAside'
import { deepenImportedSolve } from '../../coaching/history/importHistory'
import { useRound } from '../../coaching/useRound'
import type { CaptureSnapshot } from '../../device/capture'
import { currentTargetScramble, ensureSharedCapture, ensureSharedScramble, newSharedScramble, subscribeCapture, subscribeScramble, useCubedexCubeTracker } from '../../device/CubeConnection'
import { DROP_SOLVE_TURNS, useFullTurn, useTurning } from '../../device/cubeRemote'
import { setCurrentKind, useCurrentKind } from '../../device/currentKind'
import { subscribeSolveSaved } from '../../device/recordCapture'
import { buildInsights } from '../../domain/coachInsights'
import { viewRotationForHold } from '../../domain/cubeHold'
import { keyboardTimerElapsedMs } from '../../domain/keyboardTimer'
import type { SolveRecord, StageRecord } from '../../domain/models'
import { KINDS, kindOf, ofKind } from '../../domain/solveKind'
import { repositories, setPenalty } from '../../storage/database'
import { setInspection, useInspection } from '../../storage/inspection'
import { defaultPreferences, readPreferences } from '../../storage/preferences'
import { useConnectAction } from '../shell/CubeStatus'
import { BreakdownDialog } from './BreakdownDialog'
import { Cube3D } from './Cube3D'
import { KindOfferCard, KindPicker } from './KindPicker'
import { RoundCoach, useDrillByTurning } from './RoundCoach'
import { SolveAnalysis } from './SolveAnalysis'
import { SolveCockpit, type SolveMoment } from './SolveCockpit'
import { averageRows, splitsOf, timeOf } from './solveRows'
import { SolveShelf } from './SolveShelf'
import { useHandTimer } from './useHandTimer'
import { useInspectionClock } from './useInspectionClock'
import { useOfferNow } from './useKindOffer'

const NONE: never[] = []
/** The solve whose time was closed, for as long as the app is open. */
let closedLast: string | undefined
const countOf = (alg: string) => alg.split(/\s+/).filter(Boolean).length
const inSeconds = (ms: number) => (ms / 1000).toFixed(2)
const freshScramble = () => { void newSharedScramble().catch(() => undefined) }

/** The scramble and the capture belong to the whole app, so a solve started here and finished elsewhere is one solve. */
export function SolveRoute() {
  const [scramble, setScramble] = useState(currentTargetScramble)
  useEffect(() => {
    void ensureSharedScramble().then(setScramble).catch(() => undefined)
    return subscribeScramble(setScramble)
  }, [])
  useCubedexCubeTracker(scramble)

  const { link, connect } = useConnectAction()
  const connected = link.handle !== undefined
  const [capture, setCapture] = useState<CaptureSnapshot>(() => ensureSharedCapture().snapshot)
  const [justSolvedMs, setJustSolvedMs] = useState<number>()
  useEffect(() => {
    // Anything that happened between the first render and this effect would be missed otherwise.
    setCapture(ensureSharedCapture().snapshot)
    return subscribeCapture((snapshot) => {
      if (snapshot.status === 'complete' && snapshot.startedAt !== undefined && snapshot.endedAt !== undefined) setJustSolvedMs(snapshot.endedAt - snapshot.startedAt)
      else if (snapshot.status === 'solving') setJustSolvedMs(undefined)
      setCapture(snapshot)
    })
  }, [])

  const [allSolves, setSolves] = useState<SolveRecord[]>([])
  const [allStages, setStages] = useState<StageRecord[]>([])
  const [reload, setReload] = useState(0)
  const readAgain = useCallback(() => setReload((count) => count + 1), [])
  useEffect(() => subscribeSolveSaved(readAgain), [readAgain])
  useEffect(() => {
    void Promise.all([repositories.solves.all(), repositories.stages.all()])
      .then(([solves, stages]) => {
        setSolves(solves.sort((left, right) => right.endedAt - left.endedAt))
        // Saved, so from now on the solve itself says its time, with its penalty.
        setJustSolvedMs((shown) => shown !== undefined && solves[0] && Math.abs(solves[0].endedAt - solves[0].startedAt - shown) < 2 ? undefined : shown)
        setStages(stages)
      })
      .catch(() => undefined)
  }, [reload])

  const kind = useCurrentKind()
  const { solves, stages } = useMemo(() => ofKind(allSolves, allStages, kind), [allSolves, allStages, kind])
  const kindOffer = useOfferNow(allSolves, kind)
  const last = solves[0]

  const [detailId, setDetailId] = useState<string>()
  const [isShelfOpen, setIsShelfOpen] = useState(false)
  const isReading = useRef(false)
  isReading.current = detailId !== undefined || isShelfOpen
  const inspection = useInspection()
  const { timer, timerElement } = useHandTimer({ connected, pendingScramble: scramble, isReading, inspection, onSaved: readAgain })
  const isByHand = timer.phase !== 'idle' && timer.phase !== 'stopped'

  const [, setTick] = useState(0)
  useEffect(() => {
    if (timer.phase !== 'running' && capture.status !== 'solving') return
    let frame = 0
    const step = () => { setTick((count) => count + 1); frame = requestAnimationFrame(step) }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [timer.phase, capture.status])

  const [hold, setHold] = useState({ top: defaultPreferences.diagramTopColor, front: defaultPreferences.diagramFrontColor })
  useEffect(() => {
    void readPreferences().then((prefs) => setHold({ top: prefs.diagramTopColor, front: prefs.diagramFrontColor })).catch(() => undefined)
  }, [])

  const moment: SolveMoment = isByHand || capture.status === 'solving' ? 'solving'
    : capture.status === 'ready' ? 'scrambled'
      : capture.status === 'scrambling' && capture.scrambleMoves.length > 0 ? 'scrambling' : 'rest'
  const isBlack = moment === 'scrambled' || moment === 'solving'
  const inspectingSince = timer.phase.startsWith('inspection') && timer.inspectionStartedAt !== undefined ? performance.timeOrigin + timer.inspectionStartedAt
    : capture.status === 'ready' && inspection.isOn ? capture.scrambledAtWall : undefined
  const inspectionView = useInspectionClock(inspectingSince, inspection)
  const isTurning = useTurning(moment === 'scrambling')
  useStepAside(isBlack || isTurning, isBlack)
  const isAside = useAside() !== 'here'

  useFullTurn(connected && capture.status === 'solving', freshScramble, '', DROP_SOLVE_TURNS)

  const [closedTime, setClosedTime] = useState(closedLast)
  const closeTime = () => { closedLast = last?.id ?? 'none'; setClosedTime(closedLast); setJustSolvedMs(undefined) }
  const isTimeClosed = closedTime === (last?.id ?? 'none') && justSolvedMs === undefined

  const elapsed = () => {
    if (capture.status === 'solving' && capture.startedAtWall !== undefined) return inSeconds(Date.now() - capture.startedAtWall)
    if (capture.status === 'complete' && capture.startedAt !== undefined && capture.endedAt !== undefined) return inSeconds(capture.endedAt - capture.startedAt)
    if (isByHand) return inSeconds(keyboardTimerElapsedMs(timer, performance.now()))
    if (justSolvedMs !== undefined) return inSeconds(justSolvedMs)
    return (moment === 'rest' || moment === 'scrambling') && last && !isTimeClosed ? timeOf(last) : '0.00'
  }

  // The coach reads normal solves only. The others are practice with a rule of their own.
  const isNormal = kind === 'default'
  const round = useRound(isNormal ? solves : NONE, isNormal ? stages : NONE)
  const insights = useMemo(() => (isNormal ? buildInsights(stages).slice(0, 2) : []), [isNormal, stages])
  const averages = useMemo(() => averageRows(solves, last), [solves, last])
  const splits = useMemo(() => splitsOf(stages.filter((stage) => stage.solveId === last?.id)), [stages, last])
  const kindName = KINDS.find((entry) => entry.id === kind)!.name
  const line = [kindName, ...averages.filter((row) => row.emphasis && /\d/.test(row.now)).map((row) => `${row.label} ${row.now}`)].join('  ·  ')

  const detail = allSolves.find((record) => record.id === detailId)
  useEffect(() => {
    if (!detail) return
    let cancelled = false
    void deepenImportedSolve(detail).then((fresh) => { if (fresh && !cancelled) readAgain() }).catch(() => undefined)
    return () => { cancelled = true }
  }, [detail, readAgain])
  const closeDetail = useCallback(() => setDetailId(undefined), [])

  const isListening = connected && capture.status === 'scrambling' && new Set(capture.scrambleMoves.map((move) => move[0])).size < 2
  useDrillByTurning(round, { solves, stages }, isListening && !isTimeClosed && !kindOffer && !detail && !isShelfOpen)
  return (
    <>
      <SolveCockpit
        moment={moment}
        scramble={scramble}
        progress={capture.status === 'scrambling' ? { done: Math.min(capture.matchedIndex ?? 0, countOf(capture.scramble)), offTrack: capture.offTrack, undo: capture.recovery ?? [] } : undefined}
        elapsed={elapsed()}
        inspection={inspectionView}
        hasInspection={inspection.isOn}
        isTimeClosed={isTimeClosed}
        onCloseTime={closeTime}
        onToggleInspection={() => void setInspection({ isOn: !inspection.isOn })}
        timerRef={timerElement}
        connected={connected}
        connecting={link.connecting}
        splits={splits}
        line={line}
        cube={<Cube3D gyro gyroResetKey={capture.scrambledAt} viewRotation={viewRotationForHold(hold.top, hold.front)} setupAlg={[capture.startAlg ?? '', ...capture.scrambleMoves, ...capture.solveMoves].filter(Boolean).join(' ')} />}
        coach={round && <RoundCoach view={round} data={{ solves, stages }} listening={isListening} />}
        offer={kindOffer && <KindOfferCard asked={kindOffer} />}
        reminder={round?.rule}
        isAside={isAside}
        onConnect={() => void connect()}
        onNewScramble={freshScramble}
        onOpenSolve={last && (() => setDetailId(last.id))}
        onOpenShelf={() => setIsShelfOpen(true)}
      />
      {isShelfOpen && (
        <SolveShelf
          solves={allSolves}
          key={kind}
          kind={kind}
          insights={insights}
          picker={<KindPicker kind={kind} onPick={setCurrentKind} />}
          note={isNormal ? undefined : 'These count on their own. The coach leaves them out.'}
          onOpen={(id) => { setIsShelfOpen(false); setDetailId(id) }}
          onClose={() => setIsShelfOpen(false)}
        />
      )}
      {detail && (
        <BreakdownDialog title={`Solve breakdown, ${detail.penalty === 'dnf' ? 'DNF' : `${timeOf(detail)} seconds`}`} onClose={closeDetail}>
          <SolveAnalysis
            solve={detail}
            stages={allStages.filter((stage) => stage.solveId === detail.id).sort((left, right) => left.startEvent - right.startEvent)}
            history={ofKind(allSolves, allStages, kindOf(detail)).stages}
            onDeleted={() => { closeDetail(); readAgain() }}
            penalty={detail.penalty === '+2' ? 'plus_two' : detail.penalty === 'dnf' ? 'dnf' : 'none'}
            onPenalty={(next) => { void setPenalty(detail.id, next === 'plus_two' ? '+2' : next === 'dnf' ? 'dnf' : 'none').then(readAgain) }}
          />
        </BreakdownDialog>
      )}
    </>
  )
}
