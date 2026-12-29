import { css, cx } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import type { CaseSet } from '../cases/catalogue'
import { Sheet } from '../../ui/Sheet'
import { WAYS, type Way } from './choice'
import { pill, plain } from './look'
import { Results } from './Results'
import type { CaseRun, RemoteResult } from './savedResults'
import { WhatToPractise } from './WhatToPractise'

/** Everything about practising that is not the case in hand. It waits behind the line under the clock. */
export function TrainShelf({ set, isYours, canBeNamed, way, count, results, runs, onWay, onCases, onPractise, onRemove, onClose }: {
  set: CaseSet
  isYours: boolean
  canBeNamed: boolean
  way: Way
  count: string
  results: RemoteResult[]
  runs: CaseRun[]
  onWay: (way: Way) => void
  onCases: () => void
  onPractise: (caseIds: string[], set: CaseSet) => void
  onRemove: (id: string) => void
  onClose: () => void
}) {
  return (
    <Sheet label="Practice" isBlack onClose={onClose}>
      <div className={css({ display: 'flex', flexDirection: 'column', gap: '2' })}>
        <div className={css({ mb: '2' })}><WhatToPractise now="cases" onStay={onClose} /></div>
        <div role="group" aria-label="Practice mode" className={css({ display: 'flex', flexWrap: 'wrap', gap: '2', '& > *': { flex: '1 1 30%', px: '2' } })}>
          {WAYS.filter((entry) => entry.way !== 'name' || canBeNamed).map((entry) => <button key={entry.way} type="button" aria-pressed={way === entry.way} className={pill} onClick={() => onWay(entry.way)}>{entry.label}</button>)}
        </div>
        <button type="button" aria-haspopup="dialog" className={cx(plain, css({ justifyContent: 'space-between', minH: '52px' }))} onClick={onCases}>
          <span>{isYours ? 'Costs you most' : set}{' '}<span className={css({ color: 'onBodyDim', fontWeight: 'medium' })}>{count}</span></span>
          <span className={css({ color: 'onBodyDim', fontWeight: 'medium' })}>Choose cases</span>
        </button>
      </div>
      <section aria-label="Results"><Results set={set} results={results} runs={runs} onPractise={onPractise} onRemove={onRemove} /></section>
      <section aria-label="Cube controls" className={css({ fontSize: 'sm', lineHeight: '1.5', color: 'onBodyDim' })}>
        <p>Turn any side clockwise four times for the next case, or anticlockwise four times to repeat it.</p>
        <p>Tap the case to see its algorithm.</p>
        {way === 'covered' && <p>Hidden: the timer starts when you see the case, and your first turn hides it.</p>}
      </section>
      <a href={routeHref({ section: 'train', detail: 'more' })} className={plain}>Other trainers</a>
    </Sheet>
  )
}
