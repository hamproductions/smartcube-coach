import { useEffect, useMemo, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { navigate, routeHref } from '../../app/route'
import { composeSession, type SessionPlan } from '../../coaching/compose'
import type { RepResult } from '../../coaching/run/engine'
import { practiceWeek, sessionChanges } from '../../coaching/today'
import { useCoachData } from '../../coaching/useCoachData'
import { useAnyTurn, useCubeOn } from '../../device/cubeRemote'
import type { TrainerAttempt } from '../../domain/models'
import { Band, pageFrame, primaryButton, secondaryButton } from '../ui/Page'
import { readingFor } from '../../knowledge/forCoach'
import { PracticeWeek, ReadingLinks, tile, tray } from './pieces'

const DAY = 86_400_000

export function SessionEnd({ plan, results, before }: { plan: SessionPlan; results: RepResult[]; before: TrainerAttempt[] }) {
  const { data } = useCoachData()
  const started = results[0]?.at
  const earlier = useMemo(() => before.filter((attempt) => started === undefined || (attempt.recordedAt ?? 0) < started), [before, started])
  const changes = useMemo(() => (data ? sessionChanges(earlier, data.attempts, results) : []), [data, earlier, results])
  const next = useMemo(() => data && composeSession(data, 'short', Date.now() + DAY), [data])
  const cases = next?.blocks.find((block) => block.kind === 'cases')
  useEffect(() => { document.querySelector('main')?.scrollTo?.({ top: 0 }) }, [])

  const reps = results.length
  const backToSolving = useCubeOn() && plan.size === 'spot'
  useAnyTurn(backToSolving, () => navigate({ section: 'solve' }))
  return (
    <div className={pageFrame}>
      <Band>
        <header className={css({ display: 'flex', flexDirection: 'column', gap: '6', py: { base: '8', md: '14' } })}>
          <h1 className={css({ fontSize: { base: '48px', md: 'clamp(64px, 8vw, 112px)' }, lineHeight: '0.92', fontWeight: 'heavy', letterSpacing: '-0.045em' })}>{!reps ? 'Nothing to go on yet.' : plan.size === 'spot' ? 'Drill done.' : 'Done for today.'}</h1>
          {!reps && <p className={css({ fontSize: 'lg' })}>Every part was skipped, so there is nothing to coach from.</p>}
          {reps > 0 && (
            <div role="img" aria-label={`${results.filter((result) => result.clean).length} clean of ${reps}`} className={css({ display: 'flex', flexWrap: 'wrap', gap: '5px', p: '6px', bg: 'body', borderRadius: 'card', alignSelf: 'flex-start' })}>
              {results.map((result) => <span key={result.id} className={css({ w: { base: '7', md: '10' }, h: { base: '7', md: '10' }, borderRadius: 'control', bg: result.clean ? 'go' : 'stop' })} />)}
            </div>
          )}
          {backToSolving && <p className={css({ fontSize: { base: 'lg', md: '2xl' }, fontWeight: 'bold' })}>{reps && plan.reason ? 'Turn any side. The next five solves show if it helped.' : 'Turn any side to go on solving.'}</p>}
          {data && <PracticeWeek days={practiceWeek(data.attempts)} />}
        </header>
      </Band>
      {changes.length > 0 && (
        <ul aria-label="What changed" className={cx(tray, css({ maxW: '60rem' }))}>
          {changes.map((change) => (
            <li key={change.text} className={cx(tile, css({ display: 'flex', alignItems: 'center', gap: '4', fontSize: { base: 'md', md: 'lg' }, lineHeight: '1.4', fontWeight: 'medium' }))}>
              <span aria-hidden className={css({ w: '6', h: '6', flexShrink: '0', borderRadius: '7px', bg: change.good ? 'go' : 'stop' })} />
              {change.text}
            </li>
          ))}
        </ul>
      )}
      {next && (
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '1' })}>
          <p className={css({ fontSize: 'lg', lineHeight: '1.5', maxW: '58ch' })}>
            Next time: <strong className={css({ fontWeight: 'bold' })}>{next.headline.toLowerCase()}</strong>{cases && <>, then <strong className={css({ fontWeight: 'bold' })}>{cases.title}</strong></>}.
          </p>
          <ReadingLinks reading={{ guide: readingFor(next.blocks[0]).guide, sheet: cases && readingFor(cases).sheet }} />
        </div>
      )}
      <div className={css({ display: 'flex', flexWrap: 'wrap', gap: '3' })}>
        <a href={routeHref({ section: 'solve' })} className={primaryButton}>Keep solving</a>
        <a href={routeHref({ section: 'coach' })} className={secondaryButton}>Back to coach</a>
      </div>
    </div>
  )
}
