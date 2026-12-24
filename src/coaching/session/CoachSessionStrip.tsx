import { useSyncExternalStore } from 'react'
import { css } from 'styled-system/css'
import { sharedCoachSession } from './coachSessionSink'
import type { SolveSummary } from './solvePayload'

const seconds = (ms: number | undefined) => (ms === undefined ? '–' : (ms / 1000).toFixed(2))

function describeSolve(solve: SolveSummary) {
  const stages = new Map<string, number>()
  for (const stage of solve.stages) {
    const name = stage.name.replace(/^F2L.*/, 'F2L')
    stages.set(name, (stages.get(name) ?? 0) + (stage.recognitionMs ?? 0) + (stage.executionMs ?? 0))
  }
  const labels = [...stages].map(([name, ms]) => `${name} ${seconds(ms)}`)
  return `${seconds(solve.totalMs)} s · ${solve.moves} moves · ${solve.tps ?? '–'} tps · pauses ${seconds(solve.pausesOverHalfSecondMs)} s · ${labels.join(' · ')}`
}

export function CoachSessionStrip() {
  const sink = sharedCoachSession()
  const status = useSyncExternalStore(sink?.subscribe ?? (() => () => undefined), () => sink?.status)
  const unsaved = status?.unsaved ?? 0

  if (!sink || !status) return null
  const failing = status.lastError !== undefined

  return (
    <div
      role="status"
      aria-live="polite"
      className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', flexShrink: '0', gap: '3', px: '5', py: '2', borderBottomWidth: '1px', borderColor: 'floating', fontSize: 'xs', color: 'inkVariant' })}
    >
      <strong className={css({ color: failing ? 'error' : 'green', fontWeight: 'semibold' })}>
        {failing ? `Not saved: ${status.lastError}` : unsaved > 0 ? 'Saving…' : 'Saved to disk'}
      </strong>
      <span>{status.savedSolves} solves · {status.eventsSaved}/{status.eventsTotal} packets · {unsaved} pending</span>
      <span className={css({ fontFamily: 'mono' })}>data/coaching-sessions/{status.sessionId}</span>
      {failing && (
        <button
          type="button"
          onClick={() => sink.retryNow()}
          className={css({ px: '3', minH: '8', borderRadius: 'control', borderWidth: '1px', borderColor: 'floating', bg: 'transparent', color: 'ink', cursor: 'pointer', _hover: { bg: 'floating' } })}
        >Retry now</button>
      )}
      {status.analysisError && <span className={css({ flexBasis: '100%', color: 'error' })}>{status.analysisError}. Raw capture retained; analysis incomplete.</span>}
      {status.analysisPending > 0 && !status.analysisError && <span>{status.analysisPending} analysing</span>}
      {status.lastSolve && <span className={css({ flexBasis: '100%', fontFamily: 'mono', color: 'ink' })}>Last ({status.lastSolve.source}): {describeSolve(status.lastSolve)}</span>}
      {status.lastSolve && status.lastSolve.issues.length > 0 && <span className={css({ flexBasis: '100%', color: 'amber' })}>Quality: {status.lastSolve.issues.join('; ')}</span>}
    </div>
  )
}
