import { lastLayerSet } from '../train/trainers'
import { useEffect, useMemo, useRef, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { stageAdvice } from '../../domain/stageAdvice'
import { betterAlgorithmFor } from '../../domain/betterAlgorithm'
import { caseTitle, hasOwnName } from '../../domain/caseTitle'
import { coachCatalogue } from '../../domain/coachCatalogue'
import { caseRecords } from '../../coaching/run/caseRecords'
import { kindOf } from '../../domain/solveKind'
import { keepAsTheyAre } from '../../storage/keptAsNormal'
import { moveSolves } from '../../storage/moveSolves'
import { KindPicker } from './KindPicker'
import { repositories } from '../../storage/database'
import type { AlgorithmRecord, SolveRecord, StageRecord } from '../../domain/models'
import { Cube3D } from './Cube3D'
import { StepCharts, StepTable } from './SolveSteps'
import { Swatch, secs, slotLabel, smallLabel, stageMs } from './stageParts'
import { viewRotationForHold } from '../../domain/cubeHold'
import { defaultPreferences, readPreferences } from '../../storage/preferences'
import { readableTokens } from '../../domain/reconstructionText'
import { conjugateQuaternion, gyroDisplayQuaternion, gyroSensorQuaternion, holdQuaternion, type Quaternion } from '../../domain/gyro'
import { gainReason, lossReason, solveVerdict, type SolveVerdict, type StageVerdict } from '../../domain/solveVerdict'
import { turnMetrics } from '../../domain/turnMetrics'
import { setSharedScramble } from '../../device/CubeConnection'
import { caseHref, navigate, routeHref } from '../../app/route'
import { CaseTag } from '../ui/CaseTag'
import { Icon, IC } from '../ui/Icon'
import { DASH, card, mono, plain, sectionTitle } from '../ui/Page'

const STAGE_COLOURS = ['#ffffff', '#12b65a', '#3fd083', '#12b65a', '#3fd083', '#ffd500', '#3f86f0', '#9aa0ab']
const SPEEDS = [0.5, 1, 1.5, 2] as const
const LEAD_MS = 400
const PAUSE_MS = 700
const FIXED_GAP_MS = 320

const signed = (ms: number) => `${ms < 0 ? '-' : '+'}${(Math.abs(ms) / 1000).toFixed(2)}s`
const trainerForStage = (name: string) => /^cross/i.test(name) ? 'cross-plan' : name.startsWith('F2L') ? 'f2l-cube' : /^(OLL|PLL)/.test(name) ? 'cases' : undefined

const round = css({
  w: '48px', h: '48px', borderRadius: 'sticker', display: 'grid', placeItems: 'center', flexShrink: '0',
  bg: 'body', color: 'onBody', cursor: 'pointer', _hover: { bg: 'key' }, _active: { transform: 'scale(0.95)' }, _disabled: { opacity: '0.4', cursor: 'not-allowed', _hover: { bg: 'body' }, _active: { transform: 'none' } },
  _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' }
})
const pill = css({
  minH: '48px', px: '5', borderRadius: 'control', borderWidth: '2px', borderColor: 'outline', bg: 'container', color: 'ink', fontSize: 'sm', fontWeight: 'semibold', cursor: 'pointer',
  display: 'inline-flex', alignItems: 'center', gap: '2', _hover: { borderColor: 'ink' },
  _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' },
  '&[aria-pressed=true]': { bg: 'ink', color: 'surface', borderColor: 'ink' }
})

type Badge = { label: string; tone: 'green' | 'amber' | 'blue' }

function badgeFor(stage: StageRecord, verdict?: StageVerdict): Badge | undefined {
  if (stage.moveCount === 0) return undefined
  if (stage.longestPauseMs !== undefined && stage.longestPauseMs >= 1000) return { label: 'Fumble', tone: 'amber' }
  if (stage.optimalMoveCount !== undefined && stage.moveCount > 0 && (stage.turns ?? stage.moveCount) <= stage.optimalMoveCount) return { label: 'Optimal', tone: 'green' }
  if (verdict?.turnDeltaMs !== undefined && verdict.usualMs !== undefined && stage.executionMs !== undefined && verdict.turnDeltaMs <= -0.25 * (stage.executionMs - verdict.turnDeltaMs)) return { label: 'Speedy', tone: 'blue' }
  return undefined
}

const BADGE_COLOUR = { green: css({ bg: 'go', color: 'body' }), amber: css({ bg: 'stop', color: 'body' }), blue: css({ bg: 'cube.b', color: 'cube.u' }) }

function countAtOrBefore(sorted: number[], value: number) {
  let low = 0
  let high = sorted.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (sorted[middle] <= value) low = middle + 1
    else high = middle
  }
  return low
}

function copy(text: string) {
  void navigator.clipboard?.writeText(text).catch(() => undefined)
}

export type SolveAnalysisProps = {
  solve: SolveRecord
  stages: StageRecord[]
  history?: StageRecord[]
  penalty: 'none' | 'plus_two' | 'dnf'
  onPenalty(next: 'none' | 'plus_two' | 'dnf'): void
  onDeleted?(): void
}

export function SolveAnalysis({ solve, stages, history = [], penalty, onPenalty, onDeleted }: SolveAnalysisProps) {
  const [catalogue, setCatalogue] = useState<AlgorithmRecord[]>(() => coachCatalogue([]))
  useEffect(() => { void repositories.algorithms.all().then((stored) => setCatalogue(coachCatalogue(stored))).catch(() => undefined) }, [])
  const records = useMemo(() => caseRecords(stages.flatMap((stage) => stage.caseId ?? []), catalogue.filter((record) => record.setup)), [stages, catalogue])
  const [hold, setHold] = useState({ top: defaultPreferences.diagramTopColor, front: defaultPreferences.diagramFrontColor })
  useEffect(() => { void readPreferences().then((prefs) => setHold({ top: prefs.diagramTopColor, front: prefs.diagramFrontColor })).catch(() => undefined) }, [])

  const offsets = useMemo(() => solve.moveOffsetsMs?.length === solve.moves.length ? solve.moveOffsetsMs : solve.moves.map((_, index) => index * FIXED_GAP_MS), [solve])
  const duration = Math.max(offsets[offsets.length - 1] ?? 0, solve.endedAt - solve.startedAt, 1)
  const [time, setTime] = useState(duration)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<number>(1)
  const [useGyro, setUseGyro] = useState(true)
  const [openTips, setOpenTips] = useState<string>()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [notice, setNotice] = useState<string>()
  const last = useRef(0)

  useEffect(() => {
    if (!playing) return
    let frame = 0
    last.current = performance.now()
    const tick = (now: number) => {
      const elapsed = (now - last.current) * speed
      last.current = now
      setTime((current) => {
        const next = current + elapsed
        if (next >= duration) { setPlaying(false); return duration }
        return next
      })
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, speed, duration])

  const index = time < 0 ? 0 : countAtOrBefore(offsets, time)
  const seek = (next: number) => { setPlaying(false); setTime(Math.min(duration, Math.max(-LEAD_MS, next))) }
  const seekMove = (moveIndex: number) => seek(moveIndex <= 0 ? -LEAD_MS : offsets[Math.min(offsets.length, moveIndex) - 1])
  const togglePlay = () => { if (time >= duration) setTime(-LEAD_MS); setPlaying((current) => !current) }

  const playbackRotation = stages.find((stage) => stage.frame)?.frame ?? viewRotationForHold(hold.top, hold.front)
  const holdTurn = useMemo(() => holdQuaternion(playbackRotation), [playbackRotation])
  const gyroSamples = solve.gyro
  const gyroTimes = useMemo(() => gyroSamples?.map((sample) => sample[0]) ?? [], [gyroSamples])
  const basis = useMemo(() => {
    const reference = solve.gyroReference ?? gyroSamples?.[0]?.slice(1)
    const sensor = reference && gyroSensorQuaternion({ x: reference[0], y: reference[1], z: reference[2], w: reference[3] })
    return sensor ? conjugateQuaternion(sensor) : undefined
  }, [gyroSamples, solve.gyroReference])
  const orientation: Quaternion | null = useMemo(() => {
    if (!useGyro || !gyroSamples?.length || !basis) return null
    const sample = gyroSamples[Math.max(0, countAtOrBefore(gyroTimes, Math.max(0, time)) - 1)]
    const sensor = gyroSensorQuaternion({ x: sample[1], y: sample[2], z: sample[3], w: sample[4] })
    return sensor ? gyroDisplayQuaternion(basis, sensor, holdTurn) : null
  }, [useGyro, gyroSamples, gyroTimes, basis, time, holdTurn])

  const verdict = useMemo(() => solveVerdict(stages, history), [stages, history])
  const verdictFor = (stage: StageRecord) => verdict.stages.find((entry) => entry.stage.id === stage.id)

  const spans = stages.map((stage, position) => {
    const start = position === 0 ? -LEAD_MS : offsets[Math.max(0, stages[position - 1].endEvent)] ?? 0
    const firstMove = offsets[Math.min(offsets.length - 1, stage.startEvent)] ?? start
    const end = offsets[Math.min(offsets.length - 1, stage.endEvent)] ?? start
    return { stage, start, firstMove: Math.max(start, firstMove), end, colour: STAGE_COLOURS[position % STAGE_COLOURS.length] }
  })
  const span = duration + LEAD_MS
  const at = (ms: number) => ((ms + LEAD_MS) / span) * 100
  const activeStage = time < 0 ? undefined : spans.find((entry) => time <= entry.end)?.stage ?? stages[stages.length - 1]

  const rawMs = solve.endedAt - solve.startedAt
  const shownTime = penalty === 'dnf' ? 'DNF' : secs(rawMs + (penalty === 'plus_two' ? 2000 : 0))
  const metrics = useMemo(() => turnMetrics(stages.length
    ? stages.flatMap((stage) => readableTokens(solve.moves.slice(stage.startEvent, stage.endEvent + 1)).map((token) => token.text))
    : readableTokens(solve.moves).map((token) => token.text)), [solve.moves, stages])
  const tps = rawMs > 0 && metrics.htm > 0 ? (metrics.htm / (rawMs / 1000)).toFixed(2) : DASH
  const pauses = stages.reduce((sum, stage) => sum + (stage.pauseCount ?? 0), 0)
  const fluency = stages.length && solve.moves.length ? `${Math.max(0, 100 - Math.round((pauses / solve.moves.length) * 100))}%` : DASH
  const reconstructionText = stages.map((stage) => `${readableTokens(solve.moves.slice(stage.startEvent, stage.endEvent + 1)).map((token) => token.text).join(' ')} // ${stage.name}${caseTitle(stage.caseName) ? ` (${caseTitle(stage.caseName)})` : ''}`).join('\n')

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest('input:not([type=range]), textarea, select, button, a, [role=dialog]')) return
      if (event.code === 'Space') { event.preventDefault(); togglePlay() }
      else if (event.key === 'ArrowRight') { event.preventDefault(); seekMove(index + 1) }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); seekMove(index - 1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const groups = [
    { title: 'Cross', stages: stages.filter((stage) => stage.name === 'Cross') },
    { title: 'F2L', stages: stages.filter((stage) => stage.name.startsWith('F2L')) },
    { title: 'OLL', stages: stages.filter((stage) => stage.name === 'OLL') },
    { title: 'PLL', stages: stages.filter((stage) => stage.name === 'PLL') },
    { title: 'Other', stages: stages.filter((stage) => !/^(Cross|F2L|OLL|PLL)/.test(stage.name)) }
  ].filter((group) => group.stages.length > 0)

  const summary = [
    { label: 'Time', value: shownTime, tone: penalty === 'dnf' ? 'error' : undefined },
    { label: 'TPS', value: tps },
    { label: 'Turns', value: String(metrics.htm) },
    { label: 'Fluency', value: fluency, hint: 'Share of turns that were not followed by a pause' },
    { label: 'Date', value: new Date(solve.endedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) },
    { label: 'Cube', value: solve.deviceId ?? (solve.source === 'keyboard' ? 'Keyboard' : DASH) }
  ]

  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: { base: '5', md: '6' }, minW: '0' })}>
      {solve.analysisError && (
        <p role="alert" className={css({ color: 'amber', fontSize: 'sm' })}>This solve could not be re-analysed, so its breakdown is from an older analyser: <span className={mono}>{solve.analysisError}</span></p>
      )}

      <section aria-label="Summary" className={cx(card, css({ display: 'grid', gridTemplateColumns: { base: 'repeat(3, minmax(0, 1fr))', md: 'repeat(6, minmax(0, 1fr))' } }))}>
        {summary.map((item, position) => (
          <div key={item.label} title={item.hint} className={css({ p: '4', display: 'flex', flexDirection: 'column', gap: '2', minW: '0', borderLeftWidth: { base: position % 3 === 0 ? '0' : '1px', md: position === 0 ? '0' : '1px' }, borderColor: 'floating' })}>
            <span className={smallLabel}>{item.label}</span>
            <span className={cx(mono, css({ fontSize: { base: 'xl', md: '30px' }, lineHeight: '1.1', fontWeight: 'heavy', letterSpacing: '-0.02em', truncate: true }), item.tone === 'error' && css({ color: 'error' }))}>{item.value}</span>
          </div>
        ))}
      </section>

      <section aria-label="Scramble" className={cx(card, css({ overflow: 'hidden' }))}>
        <div className={css({ display: 'flex', alignItems: 'center', gap: '3', px: '5', py: '4' })}>
          <p className={cx(mono, css({ flex: '1', fontSize: { base: 'md', md: 'lg' }, lineHeight: '1.6', wordBreak: 'break-word' }))}>{solve.scramble || DASH}</p>
          <button type="button" aria-label="Copy scramble" onClick={() => { copy(solve.scramble); setNotice('Scramble copied') }} className={round}><Icon d={['M9 9h11v11H9z', 'M5 15H4V4h11v1']} size={18} /></button>
        </div>
        <button type="button" onClick={() => { void setSharedScramble(solve.scramble).then(() => navigate({ section: 'solve' })) }} className={css({ w: 'full', minH: '14', bg: 'body', color: 'onBody', fontSize: 'md', fontWeight: 'semibold', cursor: 'pointer', _hover: { bg: 'key' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-2px' } })}>Use this scramble</button>
      </section>

      <div className={css({ display: 'flex', alignItems: 'center', gap: '2', flexWrap: 'wrap' })}>
        <button type="button" aria-pressed={penalty === 'plus_two'} onClick={() => onPenalty(penalty === 'plus_two' ? 'none' : 'plus_two')} className={pill}>+2</button>
        <button type="button" aria-pressed={penalty === 'dnf'} onClick={() => onPenalty(penalty === 'dnf' ? 'none' : 'dnf')} className={pill}>DNF</button>
        {confirmDelete ? (
          <span className={css({ display: 'inline-flex', alignItems: 'center', gap: '2', fontSize: 'sm' })}>
            Delete this solve?
            <button type="button" onClick={() => { void Promise.all([repositories.solves.remove(solve.id), ...stages.map((stage) => repositories.stages.remove(stage.id))]).then(() => onDeleted?.()) }} className={css({ minH: '48px', px: '5', borderRadius: 'control', bg: 'cube.r', color: 'cube.u', fontWeight: 'semibold', cursor: 'pointer' })}>Delete</button>
            <button type="button" onClick={() => setConfirmDelete(false)} className={pill}>Keep</button>
          </span>
        ) : onDeleted && <button type="button" aria-label="Delete solve" onClick={() => setConfirmDelete(true)} className={cx(pill, css({ px: '3', color: 'error' }))}><Icon d={['M4 7h16', 'M10 11v6', 'M14 11v6', 'M6 7l1 13h10l1-13', 'M9 7V4h6v3']} size={18} /></button>}
        <button type="button" aria-label="Copy link to this solve" onClick={() => { copy(`${window.location.origin}${window.location.pathname}#/stats/${solve.id}`); setNotice('Link copied') }} className={cx(pill, css({ ml: 'auto', px: '3' }))}><Icon d={['M18 8a3 3 0 1 0-2.8-4', 'M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M8.6 13.5l6.8 4', 'M15.4 6.5l-6.8 4']} size={18} /></button>
        <KindPicker kind={kindOf(solve)} onPick={(kind) => { setNotice(undefined); void (kind === 'default' ? keepAsTheyAre([solve.id]) : Promise.resolve()).then(() => moveSolves([solve.id], kind)).catch(() => setNotice('That could not be saved')) }} label="Kind of this solve" />
        {notice && <span role="status" className={css({ fontSize: 'xs', color: 'inkVariant' })}>{notice}</span>}
      </div>

      <section aria-label="Replay and reconstruction" className={cx(card, css({ display: 'grid', gridTemplateColumns: { base: '1fr', lg: 'minmax(0, 1fr) minmax(0, 1fr)' }, overflow: 'hidden' }))}>
        <div className={css({ p: { base: '4', md: '6' }, display: 'flex', flexDirection: 'column', gap: '4' })}>
          <div className={css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '3', flexWrap: 'wrap' })}>
            <h2 id="replay-heading" className={sectionTitle}>Replay</h2>
            <div className={css({ display: 'flex', alignItems: 'center', gap: '3' })}>
              <label className={css({ display: 'flex', alignItems: 'center', gap: '2', fontSize: 'sm' })}>
                Speed
                <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))} className={css({ minH: '44px', px: '3', borderRadius: 'control', bg: 'surface', color: 'ink', fontSize: 'sm' })}>
                  {SPEEDS.map((value) => <option key={value} value={value}>x{value}</option>)}
                </select>
              </label>
              <button type="button" role="switch" aria-checked={useGyro && Boolean(gyroSamples?.length)} disabled={!gyroSamples?.length} onClick={() => setUseGyro((value) => !value)} title={gyroSamples?.length ? 'Show how you held and rotated the cube' : 'No gyro was recorded for this solve'} className={css({ display: 'flex', alignItems: 'center', gap: '2', minH: '44px', fontSize: 'sm', cursor: 'pointer', _disabled: { opacity: '0.45', cursor: 'not-allowed' } })}>
                Gyro
                <span aria-hidden className={css({ w: '11', h: '6', borderRadius: 'pill', position: 'relative', transition: 'background 120ms' })} style={{ background: useGyro && gyroSamples?.length ? '#12b65a' : '#666c78' }}>
                  <span className={css({ position: 'absolute', top: '1', w: '4', h: '4', borderRadius: 'pill', bg: 'cube.u', transition: 'left 120ms' })} style={{ left: useGyro && gyroSamples?.length ? '24px' : '4px' }} />
                </span>
              </button>
            </div>
          </div>

          <div className={css({ aspectRatio: '1', w: 'full', maxW: '24rem', mx: 'auto' })}>
            <Cube3D viewRotation={playbackRotation} setupAlg={[solve.scramble, ...solve.moves.slice(0, index)].join(' ')} orientation={orientation} />
          </div>

          <p className={cx(mono, css({ textAlign: 'center', fontSize: 'lg', color: 'inkVariant', fontVariantNumeric: 'tabular-nums' }))}>
            <strong className={css({ color: 'ink', fontWeight: 'bold' })}>{secs(Math.max(0, time))}</strong> / {secs(duration)}
            {activeStage && <span className={css({ ml: '3', fontSize: 'md', fontWeight: 'semibold', color: 'ink' })}>{slotLabel(activeStage)}</span>}
          </p>

          <div className={css({ position: 'relative', h: '8' })}>
            <div aria-hidden className={css({ position: 'absolute', insetX: '0', top: '1', h: '6', borderRadius: '8px', overflow: 'hidden', bg: 'body', borderWidth: '4px', borderColor: 'body' })}>
              {spans.map((entry) => (
                <div key={entry.stage.id}>
                  <div className={css({ position: 'absolute', top: '0', bottom: '0', opacity: '0.35' })} style={{ left: `${at(entry.start)}%`, width: `${at(entry.firstMove) - at(entry.start)}%`, background: entry.colour }} />
                  <div className={css({ position: 'absolute', top: '0', bottom: '0' })} style={{ left: `${at(entry.firstMove)}%`, width: `${Math.max(0.4, at(entry.end) - at(entry.firstMove))}%`, background: entry.colour }} />
                </div>
              ))}
            </div>
            <div aria-hidden className={css({ position: 'absolute', top: '0', w: '5px', h: '8', bg: 'stop', borderRadius: '2px', transform: 'translateX(-50%)', pointerEvents: 'none', boxShadow: '0 0 0 2px {colors.body}' })} style={{ left: `${at(Math.max(-LEAD_MS, time))}%` }} />
            <input type="range" aria-labelledby="replay-heading" aria-valuetext={`${secs(Math.max(0, time))} seconds, move ${index} of ${solve.moves.length}`} min={-LEAD_MS} max={duration} step={10} value={Math.round(time)} onChange={(event) => seek(Number(event.target.value))} className={css({ position: 'absolute', inset: '0', w: 'full', h: 'full', opacity: '0', cursor: 'pointer', m: '0' })} />
          </div>

          <div className={css({ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: { base: '2', md: '4' } })}>
            <button type="button" aria-label="Start" aria-disabled={time <= -LEAD_MS} onClick={() => seek(-LEAD_MS)} className={round}><Icon d={['M6 5v14', 'M18 6l-8 6 8 6']} size={18} /></button>
            <button type="button" aria-label="Previous move" aria-disabled={index === 0} onClick={() => seekMove(index - 1)} className={round}><Icon d="M15 18l-6-6 6-6" size={18} /></button>
            <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={togglePlay} className={css({ w: '64px', h: '64px', borderRadius: 'card', borderWidth: '4px', borderColor: 'body', display: 'grid', placeItems: 'center', bg: 'face', color: 'onFace', cursor: 'pointer', _active: { transform: 'scale(0.95)' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' } })}>
              <Icon d={playing ? ['M9 5v14', 'M15 5v14'] : IC.play} size={24} strokeWidth={2.4} />
            </button>
            <button type="button" aria-label="Next move" aria-disabled={index >= solve.moves.length} onClick={() => seekMove(index + 1)} className={round}><Icon d="M9 18l6-6-6-6" size={18} /></button>
            <button type="button" aria-label="End" aria-disabled={time >= duration} onClick={() => seek(duration)} className={round}><Icon d={['M18 5v14', 'M6 6l8 6-8 6']} size={18} /></button>
          </div>
          <p className={css({ fontSize: 'xs', color: 'inkVariant', textAlign: 'center' })}>Space plays and pauses, arrow keys step. Tap any move in the breakdown to jump there.</p>
        </div>

        <div className={css({ bg: 'surface', p: { base: '4', md: '6' }, m: { base: '2', md: '3' }, borderRadius: 'sticker', display: 'flex', flexDirection: 'column', gap: '4', maxH: { lg: '48rem' }, overflowY: { lg: 'auto' } })}>
          {stages.length === 0 && <p className={css({ color: 'inkVariant', fontSize: 'sm' })}>No reconstruction for this solve. Stage splits come from smart cube solves; a keyboard solve has no moves to split.</p>}
          {groups.map((group) => {
            const groupMs = group.stages.reduce((sum, stage) => sum + (stageMs(stage) ?? 0), 0)
            const single = group.stages.length === 1 && group.title !== 'F2L'
            return (
              <div key={group.title} className={css({ display: 'flex', flexDirection: 'column', gap: '3', pb: '4', borderBottomWidth: '1px', borderColor: 'floating', _last: { borderBottomWidth: '0', pb: '0' } })}>
                {!single && <h3 className={cx(mono, css({ fontSize: 'lg', fontWeight: 'bold' }))}>{group.title} <span className={css({ color: 'inkVariant', fontWeight: 'medium', ml: '2' })}>{secs(groupMs)} s</span></h3>}
                {group.stages.map((stage) => {
                  const judged = verdictFor(stage)
                  const badge = badgeFor(stage, judged)
                  const tokens = readableTokens(solve.moves.slice(stage.startEvent, stage.endEvent + 1))
                  const better = betterAlgorithmFor(stage, catalogue)
                  const advice = stageAdvice(stage, stages)
                  const tips = Boolean(better || advice || stage.setupAlg)
                  const active = activeStage?.id === stage.id
                  return (
                    <div key={stage.id} aria-current={active ? 'step' : undefined} className={css({ display: 'flex', flexDirection: 'column', gap: '1.5', pl: single ? '0' : '3' })}>
                      <div className={css({ display: 'flex', alignItems: 'center', gap: '2', flexWrap: 'wrap' })}>
                        <button type="button" onClick={() => seekMove(stage.startEvent)} className={css({ display: 'inline-flex', alignItems: 'center', gap: '2', minH: '44px', cursor: 'pointer', _hover: { color: 'good' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink' } })}>
                          <Swatch colours={stage.slotColours} />
                          <span className={cx(mono, css({ fontWeight: 'bold' }, active && { bg: 'face', color: 'onFace', px: '1.5', borderRadius: '6px' }))}>{slotLabel(stage)}</span>
                          {single && <span className={cx(mono, css({ color: 'inkVariant' }))}>{secs(stageMs(stage))} s</span>}
                        </button>
                        {badge && <span className={cx(mono, css({ px: '2', py: '0.5', borderRadius: '6px', fontSize: 'xs', fontWeight: 'bold' }), BADGE_COLOUR[badge.tone])}>{badge.label}</span>}
                        <StageCase stage={stage} record={records.get(stage.caseId ?? '')} />
                        {!single && <span className={cx(mono, css({ fontSize: 'xs', color: 'inkVariant' }))}>{secs(stageMs(stage))}s</span>}
                        {judged?.deltaMs !== undefined && Math.abs(judged.deltaMs) >= 100 && <span className={cx(mono, css({ fontSize: 'xs', color: judged.deltaMs < 0 ? 'good' : 'error' }))} title={`Your usual ${slotLabel(stage)}: ${secs(judged.usualMs)}s`}>{signed(judged.deltaMs)}</span>}
                        {trainerForStage(stage.name) && <a href={routeHref({ section: 'train', detail: trainerForStage(stage.name), item: lastLayerSet(stage.name) })} className={css({ ml: 'auto', minH: '44px', px: '2', display: 'inline-flex', alignItems: 'center', fontSize: 'sm', fontWeight: 'semibold', color: 'ink', textDecoration: 'underline', textUnderlineOffset: '3px', _focusVisible: { outline: '3px solid', outlineColor: 'ink' } })}>Train</a>}
                        {tips && <button type="button" aria-expanded={openTips === stage.id} aria-label={`Tips for ${slotLabel(stage)}`} onClick={() => setOpenTips((current) => current === stage.id ? undefined : stage.id)} className={css({ ml: trainerForStage(stage.name) ? '0' : 'auto', w: '44px', h: '44px', display: 'grid', placeItems: 'center', color: 'inkVariant', cursor: 'pointer', _hover: { color: 'ink' } })}><Icon d={openTips === stage.id ? 'M6 15l6-6 6 6' : 'M9 18l6-6-6-6'} size={16} /></button>}
                      </div>
                      <p className={cx(mono, css({ display: 'flex', flexWrap: 'wrap', columnGap: '1', rowGap: '1', fontSize: 'md', pl: single ? '0' : '1' }))}>
                        {tokens.length === 0 ? <span className={smallLabel}>No turns</span> : tokens.map((token) => {
                          const start = stage.startEvent + token.start
                          const end = stage.startEvent + token.end
                          const current = index > start && index <= end + 1
                          const done = end < index
                          return (
                            <button key={`${token.text}-${token.start}`} type="button" aria-current={current ? 'step' : undefined} onClick={() => seekMove(end + 1)}
                              className={css({ minW: { base: '44px', md: '32px' }, minH: { base: '44px', md: '32px' }, px: '1', borderRadius: '6px', fontWeight: 'medium', color: done ? 'inkVariant' : 'ink', _hover: { bg: 'floating' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink' } }, current && { bg: 'face', color: 'onFace', fontWeight: 'bold', _hover: { bg: 'face' } })}
                            >{token.text}</button>
                          )
                        })}
                      </p>
                      {openTips === stage.id && (
                        <div className={css({ display: 'flex', flexDirection: 'column', gap: '2', fontSize: 'xs', pl: '1' })}>
                          {better && <p className={css({ color: 'good' })}>You took {stage.moveCount} turns. {better.moveCount} do it: <span className={mono}>{better.algorithm}</span></p>}
                          {advice && <p className={css({ color: 'amber' })}>{plain(advice)}</p>}
                          {stage.setupAlg && <p className={css({ color: 'inkVariant' })}>Practise this case from solved: <span className={cx(mono, css({ color: 'ink', wordBreak: 'break-word' }))}>{stage.setupAlg}</span></p>}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
          {stages.length > 0 && (
            <div className={css({ display: 'flex', justifyContent: 'flex-end' })}>
              <button type="button" onClick={() => { copy(reconstructionText); setNotice('Reconstruction copied') }} className={pill}>Copy reconstruction</button>
            </div>
          )}
        </div>
      </section>

      <VerdictPanel verdict={verdict} onSeek={(stage) => seekMove(stage.startEvent)} />

      {stages.length > 0 && <StepCharts stages={stages} solve={solve} penalty={penalty} activeId={activeStage?.id} tokensFor={(stage) => readableTokens(solve.moves.slice(stage.startEvent, stage.endEvent + 1)).map((token) => token.text)} />}

      {stages.length > 0 && <StepTable records={records} stages={stages} spans={spans} activeId={activeStage?.id} tokensFor={(stage) => readableTokens(solve.moves.slice(stage.startEvent, stage.endEvent + 1)).map((token) => token.text)} />}
    </div>
  )
}

function StageCase({ stage, record }: { stage: StageRecord; record: AlgorithmRecord | undefined }) {
  if (record) return <a href={caseHref(record.id)} className={css({ color: 'ink', borderRadius: 'control', textUnderlineOffset: '3px', _focusVisible: { outline: '3px solid', outlineColor: 'ink' } })}><CaseTag record={record} size={56} className={css({ fontSize: 'sm', fontWeight: 'semibold' })} /></a>
  const title = caseTitle(stage.caseName)
  return title ? <span className={css({ px: '2', py: '0.5', borderRadius: '6px', bg: 'floating', fontSize: 'xs', fontWeight: 'medium' })}>{title}</span> : null
}

function VerdictPanel({ verdict, onSeek }: { verdict: SolveVerdict; onSeek: (stage: StageRecord) => void }) {
  const judged = verdict.stages.filter((entry) => entry.deltaMs !== undefined).length
  if (judged === 0) {
    return <p className={cx(card, css({ p: '4', fontSize: 'sm', color: 'inkVariant' }))}>After three more smart cube solves, every stage is compared with your own average here, so you can see where this solve gained and lost time.</p>
  }
  const row = (entry: StageVerdict, tone: 'good' | 'bad') => (
    <li key={entry.stage.id}>
      <button type="button" onClick={() => onSeek(entry.stage)} className={css({ w: 'full', minH: '44px', display: 'flex', alignItems: 'baseline', gap: '2', flexWrap: 'wrap', textAlign: 'left', cursor: 'pointer', _hover: { color: 'good' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink' } })}>
        <span className={css({ fontWeight: 'medium' })}>{slotLabel(entry.stage)}{entry.stage.caseName && hasOwnName(entry.stage.caseName) ? `, ${caseTitle(entry.stage.caseName)}` : ''}</span>
        <span className={cx(mono, css({ fontSize: 'sm', color: tone === 'good' ? 'good' : 'error' }))}>{signed(entry.deltaMs ?? 0)}</span>
        <span className={css({ fontSize: 'sm', color: 'inkVariant' })}>{tone === 'good' ? gainReason(entry) : lossReason(entry)}</span>
      </button>
    </li>
  )
  return (
    <section aria-label="How this solve went" className={css({ display: 'grid', gap: '4', gridTemplateColumns: { base: '1fr', md: 'repeat(2, minmax(0, 1fr))' } })}>
      <div className={cx(card, css({ p: '5', display: 'flex', flexDirection: 'column', gap: '2' }))}>
        <h2 className={css({ display: 'flex', alignItems: 'center', gap: '3', fontSize: 'lg', fontWeight: 'bold', _before: { content: '""', w: '5', h: '5', borderRadius: '6px', borderWidth: '3px', borderColor: 'body', bg: 'stop' } })}>Where you lost time</h2>
        {verdict.biggestLoss && <p>Biggest loss: <strong>{slotLabel(verdict.biggestLoss.stage)}</strong>, {secs(verdict.biggestLoss.deltaMs)}s over your usual {secs(verdict.biggestLoss.usualMs)}s, because {lossReason(verdict.biggestLoss)}.</p>}
        {verdict.bad.length ? <ul className={css({ listStyle: 'none', m: '0', p: '0' })}>{verdict.bad.map((entry) => row(entry, 'bad'))}</ul> : <p className={css({ fontSize: 'sm', color: 'inkVariant' })}>No stage was slower than your usual.</p>}
      </div>
      <div className={cx(card, css({ p: '5', display: 'flex', flexDirection: 'column', gap: '2' }))}>
        <h2 className={css({ display: 'flex', alignItems: 'center', gap: '3', fontSize: 'lg', fontWeight: 'bold', _before: { content: '""', w: '5', h: '5', borderRadius: '6px', borderWidth: '3px', borderColor: 'body', bg: 'go' } })}>What went well</h2>
        {verdict.good.length ? <ul className={css({ listStyle: 'none', m: '0', p: '0' })}>{verdict.good.map((entry) => row(entry, 'good'))}</ul> : <p className={css({ fontSize: 'sm', color: 'inkVariant' })}>No stage beat your usual this time.</p>}
      </div>
    </section>
  )
}
