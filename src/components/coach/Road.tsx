import { css, cx } from 'styled-system/css'
import { composeSpot, type CoachData } from '../../coaching/compose'
import type { Lever, Road as RoadData } from '../../coaching/road'
import { startRun } from '../../coaching/run/savedRun'
import { bandPrimary, secondaryButton } from '../ui/Page'
import { tile, tray } from './pieces'

const LEVER: Record<Lever, { title: string; how: string; drill: string }> = {
  pauses: { title: 'Fewer stops', how: 'The cross in one go, then no stop between pairs.', drill: 'Drill fewer stops' },
  turns: { title: 'Fewer turns', how: 'A shorter cross, and the same short solution for a pair every time.', drill: 'Drill the short way' },
  pace: { title: 'Quicker algorithms', how: 'Each last layer algorithm as fast as your best one.', drill: 'Drill speed' }
}

export function Road({ road, data }: { road: RoadData; data: CoachData }) {
  const next = road.steps.find((step) => step.state === 'now')
  const main = road.checks.find((check) => check.lever === road.lever)
  const drill = (lever: Lever) => { void startRun(composeSpot(data, { lever })) }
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
        <div className={css({ display: 'grid', gap: '4', gridTemplateColumns: { base: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' } })}>
          {main && (
            <section aria-label="What holds you back most" className={css({ bg: 'face', color: 'onFace', borderRadius: 'card', p: { base: '5', md: '7' }, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4' })}>
              <Meter filled={main.filled} parts={main.parts} label={`${main.filled} of ${main.parts} of the way`} />
              <h3 className={css({ fontSize: { base: '30px', md: '44px' }, lineHeight: '1', fontWeight: 'heavy', letterSpacing: '-0.035em' })}>{LEVER[main.lever].title}</h3>
              <p className={css({ fontSize: { base: 'md', md: 'lg' }, lineHeight: '1.45', maxW: '36ch', flex: '1' })}>{LEVER[main.lever].how} This is the largest gap between you and sub-{next.seconds}.</p>
              <button type="button" className={bandPrimary} onClick={() => drill(main.lever)}>{LEVER[main.lever].drill}</button>
            </section>
          )}
          <ul className={css({ listStyle: 'none', p: '0', m: '0', display: 'grid', gap: '4', alignContent: 'start' })}>
            {road.checks.filter((check) => check !== main).map((check) => (
              <li key={check.lever} className={cx(tile, css({ borderRadius: 'card', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: '5', rowGap: '3' }))}>
                <div className={css({ display: 'flex', flexDirection: 'column', gap: '1.5', flex: '1 1 14rem', minW: '0' })}>
                  <h3 className={css({ fontSize: 'lg', lineHeight: '1.2', fontWeight: 'bold' })}>{LEVER[check.lever].title}</h3>
                  <p className={css({ fontSize: 'sm', lineHeight: '1.45', color: 'inkVariant' })}>{check.done ? `Good enough for sub-${next.seconds} already.` : LEVER[check.lever].how}</p>
                  <Meter filled={check.filled} parts={check.parts} label={`${check.filled} of ${check.parts} of the way`} />
                </div>
                {!check.done && <button type="button" className={secondaryButton} onClick={() => drill(check.lever)}>{LEVER[check.lever].drill}</button>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {road.arrived && <p className={css({ fontSize: 'lg', fontWeight: 'semibold' })}>Your last hundred solves average under ten seconds.</p>}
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
