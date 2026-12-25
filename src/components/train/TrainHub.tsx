import { useEffect, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { routeHref } from '../../app/route'
import { PLAN } from '../../coaching/plan'
import { TRAINERS, TRAINER_STAGES } from './trainers'
import { Face } from '../ui/Face'
import { PageHeader, card, pageFrame, primaryButton, secondaryButton, sectionTitle } from '../ui/Page'
import { repositories } from '../../storage/database'
import { buildInsights, type Insight } from '../../domain/coachInsights'
import { InsightCard } from '../history/InsightCard'
import { trainerForInsight } from '../history/CoachingHistory'

const CUBE_LABEL = { required: 'Needs a smart cube', optional: 'Runs from your cube', none: 'No cube needed' } as const

export function TrainHub() {
  const [focus, setFocus] = useState<Insight>()
  useEffect(() => {
    void repositories.stages.all().then((stages) => {
      const top = buildInsights(stages).find((insight) => insight.trainer ?? trainerForInsight(insight))
      if (top) setFocus({ ...top, trainer: top.trainer ?? trainerForInsight(top)?.id })
    }).catch(() => undefined)
  }, [])
  return (
    <div className={pageFrame}>
      <PageHeader title="Train" description="Pick the part of the solve you want faster. With your cube on, every trainer starts, answers and moves on by turning it." />
      <div className={css({ display: 'grid', gap: '4', gridTemplateColumns: { base: 'minmax(0, 1fr)', lg: focus ? 'minmax(0, 3fr) minmax(0, 2fr)' : 'minmax(0, 1fr)' }, alignItems: 'stretch' })}>
        {focus && (
          <section aria-labelledby="focus-heading" className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}>
            <h2 id="focus-heading" className={sectionTitle}>From your solves: start here</h2>
            <InsightCard insight={focus} />
          </section>
        )}
        <section aria-labelledby="plan-heading" className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}>
          <h2 id="plan-heading" className={sectionTitle}>Your plan</h2>
          <div className={cx(card, css({ flex: '1', p: { base: '5', md: '6' }, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', gap: '5' }))}>
            <p className={css({ fontSize: 'md', lineHeight: '1.5' })}>{PLAN.map((group) => group.title).join(', ')}. Every drill opens its trainer set to your weak cases.</p>
            <a href={routeHref({ section: 'train', detail: 'plan' })} className={focus ? secondaryButton : primaryButton}>Open your plan</a>
          </div>
        </section>
      </div>
      {TRAINER_STAGES.map((stage) => (
        <section key={stage} aria-labelledby={`stage-${stage}`} className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}>
          <h2 id={`stage-${stage}`} className={sectionTitle}>{stage}</h2>
          <ul className={css({ display: 'grid', gap: '3', gridTemplateColumns: { base: '1fr', md: 'repeat(2, minmax(0, 1fr))' }, listStyle: 'none', p: '0', m: '0' })}>
            {TRAINERS.filter((trainer) => trainer.stage === stage).map((trainer) => (
              <li key={trainer.id}>
                <a
                  href={routeHref({ section: 'train', detail: trainer.id })}
                  className={css({
                    h: 'full', display: 'flex', alignItems: 'center', gap: '5', p: { base: '4', md: '5' }, bg: 'container', borderRadius: 'card', borderWidth: '3px', borderColor: 'transparent',
                    color: 'ink', textDecoration: 'none', transition: 'border-color 120ms, transform 90ms', _hover: { borderColor: 'ink' }, _active: { transform: 'scale(0.985)' }
                  })}
                >
                  <Face stickers={trainer.face} size={84} />
                  <span className={css({ display: 'flex', flexDirection: 'column', gap: '1', minW: '0' })}>
                    <span className={css({ fontWeight: 'bold', fontSize: 'lg', lineHeight: '1.2' })}>{trainer.name}</span>
                    <span className={css({ color: 'inkVariant', fontSize: 'sm', lineHeight: '1.45' })}>{trainer.purpose}</span>
                    <span className={css({ fontSize: 'xs', fontWeight: 'semibold', pt: '1' })}>{CUBE_LABEL[trainer.cube]}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
