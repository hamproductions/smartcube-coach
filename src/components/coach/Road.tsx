import { css, cx } from 'styled-system/css'
import { composeSpot, type CoachData } from '../../coaching/compose'
import type { Lever, Road as RoadData } from '../../coaching/road'
import { startRun } from '../../coaching/run/savedRun'
import { secondaryButton } from '../ui/Page'
import { tile, tray } from './pieces'

const LEVER: Record<Lever, { title: string; how: string; drill: string }> = {
  pauses: { title: 'Hands that never stop', how: 'The cross in one go, then no stop between pairs.', drill: 'Drill no stops' },
  turns: { title: 'Fewer turns', how: 'A shorter cross, and the same short solution for a pair every time.', drill: 'Drill the short way' },
  pace: { title: 'Quicker algorithms', how: 'Each last layer algorithm as fast as your best one.', drill: 'Drill speed' }
}

export function Road({ road, data }: { road: RoadData; data: CoachData }) {
  const next = road.steps.find((step) => step.state === 'now')
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}>
      <ol aria-label="Steps to sub-10" className={cx(tray, css({ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }))}>
        {road.steps.map((step) => (
          <li key={step.seconds} aria-current={step.state === 'now' ? 'step' : undefined} className={css(
            { borderRadius: 'sticker', py: { base: '3', md: '4' }, textAlign: 'center', fontSize: { base: 'sm', sm: 'lg', md: 'xl' }, fontWeight: 'bold', letterSpacing: '-0.02em', bg: 'key', color: 'onBodyDim' },
            step.state === 'done' && { bg: 'go', color: 'body' }, step.state === 'now' && { bg: 'face', color: 'onFace' }
          )}>
            <span className={css({ srOnly: true })}>{step.state === 'done' ? 'Done: ' : step.state === 'now' ? 'Working on: ' : 'Later: '}</span>Sub-{step.seconds}
          </li>
        ))}
      </ol>
      {next && (
        <ul className={css({ listStyle: 'none', p: '0', m: '0', display: 'grid', gap: '3', gridTemplateColumns: { base: '1fr', md: 'repeat(3, minmax(0, 1fr))' } })}>
          {road.checks.map((check) => {
            const copy = LEVER[check.lever]
            const most = road.lever === check.lever
            return (
              <li key={check.lever} className={cx(tile, css({ display: 'flex', flexDirection: 'column', gap: '3' }))}>
                <Meter filled={check.filled} parts={check.parts} label={`${check.filled} of ${check.parts} of the way`} />
                <div className={css({ display: 'flex', flexDirection: 'column', gap: '1', flex: '1' })}>
                  <h3 className={css({ fontSize: 'lg', lineHeight: '1.2', fontWeight: 'bold' })}>{copy.title}</h3>
                  <p className={css({ fontSize: 'sm', lineHeight: '1.5', color: 'inkVariant' })}>{check.done ? `Good enough for sub-${next.seconds} already.` : most ? `${copy.how} This holds you back most right now.` : copy.how}</p>
                </div>
                {!check.done && <button type="button" className={cx(secondaryButton, css({ alignSelf: 'flex-start' }))} onClick={() => void startRun(composeSpot(data, { lever: check.lever }))}>{copy.drill}</button>}
              </li>
            )
          })}
        </ul>
      )}
      {road.arrived && <p className={css({ fontSize: 'lg', fontWeight: 'semibold' })}>Your last hundred solves average under ten seconds. The coach keeps you there.</p>}
    </div>
  )
}

export function Meter({ filled, parts, label }: { filled: number; parts: number; label: string }) {
  return (
    <span role="img" aria-label={label} className={css({ alignSelf: 'flex-start', display: 'flex', gap: '3px', p: '3px', borderRadius: '9px', bg: 'body' })}>
      {Array.from({ length: parts }, (_, index) => <span key={index} className={css({ w: '7', h: '4', borderRadius: '6px', bg: index < filled ? 'go' : 'key' })} />)}
    </span>
  )
}
