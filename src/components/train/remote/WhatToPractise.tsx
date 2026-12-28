import { css } from 'styled-system/css'
import { navigate } from '../../../app/route'
import { pill } from './look'
import type { Practised } from './usePractised'

const PLACES: Array<{ what: Practised['what']; label: string; detail: string }> = [{ what: 'cases', label: 'Cases', detail: 'cases' }, { what: 'cross', label: 'Cross', detail: 'cross-plan' }, { what: 'pairs', label: 'Pairs', detail: 'pairs' }]

export function WhatToPractise({ now, onStay }: { now: Practised['what']; onStay: () => void }) {
  return (
    <div role="group" aria-label="What to practise" className={css({ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '2' })}>
      {PLACES.map(({ what, label, detail }) => <button key={what} type="button" aria-pressed={what === now} className={pill} onClick={() => what === now ? onStay() : navigate({ section: 'train', detail })}>{label}</button>)}
    </div>
  )
}
