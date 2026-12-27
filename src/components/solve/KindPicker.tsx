import { css, cx } from 'styled-system/css'
import { KINDS, type KindOffer, type SolveKind } from '../../domain/solveKind'
import { card, primaryButton, secondaryButton } from '../ui/Page'
import type { Asked } from './useKindOffer'

const segment = css({
  flex: '1', minW: '0', minH: '44px', px: { base: '3', md: '5' }, borderRadius: 'sticker', color: 'onBodyDim', fontSize: { base: 'sm', md: 'md' }, fontWeight: 'medium', cursor: 'pointer', whiteSpace: 'nowrap',
  _hover: { color: 'onBody' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' },
  '&[aria-pressed=true]': { bg: 'face', color: 'onFace', fontWeight: 'bold' }
})

export function KindPicker({ kind, onPick, label = 'Kind of solves' }: { kind: SolveKind; onPick(kind: SolveKind): void; label?: string }) {
  return (
    <div role="group" aria-label={label} className={css({ display: 'flex', gap: '1', p: '1', bg: 'body', borderRadius: 'control', w: 'full', maxW: '26rem' })}>
      {KINDS.map(({ id, name }) => <button key={id} type="button" aria-pressed={kind === id} onClick={(event) => {
        // A tapped button would keep the space bar for itself, which starts the timer.
        if (event.detail) event.currentTarget.blur()
        onPick(id)
      }} className={segment}>{name}</button>)}
    </div>
  )
}

const sayOffer = ({ to, ids }: KindOffer, isHistory: boolean) => {
  if (isHistory) return `${ids.length} of your solves look one-handed. Kept apart, they no longer count in your averages and the coach leaves them out.`
  if (to === 'default') return `Your last ${ids.length} solves look two-handed again.`
  return to === 'slow' ? `Your last ${ids.length} solves were much slower than usual. Slow practice?` : `Your last ${ids.length} solves look one-handed.`
}

export function KindOfferCard({ asked: { offer, problem, accept, decline }, isHistory = false }: { asked: Asked; isHistory?: boolean }) {
  return (
    <div role="status" className={cx(card, css({ w: 'full', maxW: '46rem', p: '4', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '3' }))}>
      <p className={css({ flex: '1 1 14rem', fontSize: 'md', lineHeight: '1.35', fontWeight: 'medium' })}>{sayOffer(offer, isHistory)}</p>
      <div className={css({ display: 'flex', gap: '2' })}>
        <button type="button" className={primaryButton} onClick={accept}>{offer.to === 'default' ? 'Back to normal' : 'Keep them apart'}</button>
        <button type="button" className={secondaryButton} onClick={decline}>No</button>
      </div>
      {problem && <p role="alert" className={css({ w: 'full', color: 'error', fontSize: 'sm' })}>{problem}</p>}
    </div>
  )
}
