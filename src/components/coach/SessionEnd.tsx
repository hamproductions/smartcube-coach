import { useEffect, useMemo, useState } from 'react'
import { css } from 'styled-system/css'
import { routeHref } from '../../app/route'
import { composeSession, type SessionPlan } from '../../coaching/compose'
import type { RepResult } from '../../coaching/run/engine'
import { practiceWeek, sessionChanges } from '../../coaching/today'
import { useCoachData } from '../../coaching/useCoachData'
import type { TrainerAttempt } from '../../domain/models'
import { pageFrame, primaryButton, secondaryButton } from '../ui/Page'
import { PracticeWeek } from './pieces'

const DAY = 86_400_000

export function SessionEnd({ plan, results, before }: { plan: SessionPlan; results: RepResult[]; before: TrainerAttempt[] }) {
  const { data } = useCoachData()
  const started = results[0]?.at
  const earlier = useMemo(() => before.filter((attempt) => started === undefined || (attempt.recordedAt ?? 0) < started), [before, started])
  const changes = useMemo(() => (data ? sessionChanges(earlier, data.attempts, results) : []), [data, earlier, results])
  const next = useMemo(() => data && composeSession(data, 'short', Date.now() + DAY), [data])
  const cases = next?.blocks.find((block) => block.kind === 'cases')
  useEffect(() => { document.querySelector('main')?.scrollTo?.({ top: 0 }) }, [])

  return (
    <div className={pageFrame}>
      <header className={css({ display: 'flex', flexDirection: 'column', gap: '3', pt: { md: '6' } })}>
        <h1 className={css({ fontSize: { base: '34px', md: '52px' }, lineHeight: '1.05', fontWeight: 'semibold', letterSpacing: '-0.03em' })}>{!results.length ? 'Nothing to go on yet.' : plan.size === 'spot' ? 'Drill done.' : 'Done for today.'}</h1>
        {!results.length && <p className={css({ color: 'inkVariant' })}>Every part was skipped, so there is nothing to coach from.</p>}
      </header>
      {changes.length > 0 && (
        <ul aria-label="What changed" className={css({ listStyle: 'none', p: '0', m: '0', borderBottomWidth: '1px', borderColor: 'floating', maxW: '52rem' })}>
          {changes.map((change) => (
            <li key={change.text} className={css({ display: 'flex', alignItems: 'baseline', gap: '4', py: '4', borderTopWidth: '1px', borderColor: 'floating', fontSize: { base: 'md', md: 'lg' }, lineHeight: '1.45' })}>
              <span aria-hidden className={css({ w: '3', h: '3', flexShrink: '0', borderRadius: 'pill', borderWidth: '2px', borderColor: change.good ? 'green' : 'outline', bg: change.good ? 'green' : 'transparent' })} />
              {change.text}
            </li>
          ))}
        </ul>
      )}
      {data && <PracticeWeek days={practiceWeek(data.attempts)} />}
      {next && (
        <p className={css({ fontSize: 'md', lineHeight: '1.55', color: 'inkVariant', maxW: '58ch' })}>
          Next time: <span className={css({ color: 'ink' })}>{next.headline.toLowerCase()}</span>{cases && <>, then <span className={css({ color: 'ink' })}>{cases.title}</span></>}.
        </p>
      )}
      <div className={css({ display: 'flex', flexWrap: 'wrap', gap: '3' })}>
        <a href={routeHref({ section: 'solve' })} className={primaryButton}>Keep solving</a>
        <a href={routeHref({ section: 'coach' })} className={secondaryButton}>Back to coach</a>
      </div>
    </div>
  )
}
