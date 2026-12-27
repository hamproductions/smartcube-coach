import type { ReactNode } from 'react'
import { css, cx } from 'styled-system/css'
import type { Insight } from '../../domain/coachInsights'
import { routeHref } from '../../app/route'
import { lastLayerSet, trainerById } from '../train/trainers'
import { card, mono, plain, primaryButton, secondaryButton } from '../ui/Page'

export function InsightCard({ insight, extra }: { insight: Insight; extra?: ReactNode }) {
  const trainer = trainerById(insight.trainer)
  return (
    <article className={cx(card, css({ h: 'full', p: { base: '5', md: '6' }, display: 'flex', flexDirection: 'column', gap: '4' }))}>
      <div className={css({ display: 'flex', flexDirection: 'column', gap: '1' })}>
        <h3 className={css({ fontSize: { base: 'lg', md: 'xl' }, lineHeight: '1.15', fontWeight: 'bold', letterSpacing: '-0.02em', textWrap: 'balance' })}>{plain(insight.headline)}</h3>
        <p className={cx(mono, css({ fontSize: 'sm', color: 'inkVariant', lineHeight: '1.5' }))}>{plain(insight.evidence)}</p>
      </div>
      {insight.action && (
        <p className={css({ fontSize: 'md', lineHeight: '1.5' })}><strong className={css({ fontWeight: 'bold' })}>Do this: </strong>{plain(insight.action)}</p>
      )}
      {!insight.action && insight.detail && <p className={css({ fontSize: 'sm', color: 'inkVariant', lineHeight: '1.6' })}>{plain(insight.detail)}</p>}
      {(trainer || insight.example || extra) && (
        <div className={css({ mt: 'auto', display: 'flex', gap: '3', flexWrap: 'wrap', alignItems: 'center' })}>
          {trainer && <a href={routeHref({ section: 'train', detail: trainer.id, item: trainer.id === 'cases' ? lastLayerSet(insight.stage) : undefined })} className={primaryButton}>Train: {trainer.name}</a>}
          {insight.example && <a href={routeHref({ section: 'stats', detail: insight.example.solveId })} className={secondaryButton}>Replay worst solve</a>}
          {extra}
          {insight.example && <span className={cx(mono, css({ fontSize: 'xs', color: 'inkVariant' }))}>{insight.example.label}</span>}
        </div>
      )}
    </article>
  )
}
