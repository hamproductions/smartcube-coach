import { css } from 'styled-system/css'
import { navigate, routeHref } from '../../../app/route'
import { isEasyFirst, passedBy, type PairsResult } from '../../../coaching/pairsDrill'
import type { Filtered } from '../../../domain/resultFilter'
import { Sheet } from '../../ui/Sheet'
import { seconds } from '../cases/hooks'
import { pill, plain } from './look'
import { ResultList, mean } from './ResultList'
import { WhatToPractise } from './WhatToPractise'

const read = (result: PairsResult): Filtered => ({ at: result.at, ms: result.ms, isMissed: !result.isDone })
const standing = ({ pairs }: PairsResult) => pairs.reduce((sum, { sideMs }) => sum + sideMs, 0)
const turns = ({ pairs }: PairsResult) => pairs.reduce((sum, pair) => sum + pair.turns, 0)
const sums = (found: PairsResult[]): Array<[string, string | undefined]> => {
  const done = found.filter(({ isDone }) => isDone)
  return [
    ['Easy ones first', `${done.filter(isEasyFirst).length} of ${done.length}`],
    ['Time', seconds(mean(done.map(({ ms }) => ms)))],
    ['Of that, before the pairs', seconds(mean(done.map(standing)))],
    ['Turns', mean(done.map(turns))?.toFixed(1)]
  ]
}
const line = (result: PairsResult) => ({
  title: !result.isDone ? `${result.pairs.length} of 4 in` : passedBy(result) ? `${passedBy(result)} easy ${passedBy(result) === 1 ? 'one' : 'ones'} passed by` : 'Easy ones first',
  detail: `${turns(result)} turns, ${seconds(standing(result))} before the pairs, look ${seconds(result.lookMs)}`
})

/** The two ways to practise pairs. */
export function PairsWays({ isHeld, onStay }: { isHeld: boolean; onStay: () => void }) {
  const to = (held: boolean) => () => held === isHeld ? onStay() : navigate({ section: 'train', detail: held ? 'held-still' : 'pairs' })
  return (
    <div role="group" aria-label="How" className={css({ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2' })}>
      <button type="button" aria-pressed={!isHeld} className={pill} onClick={to(false)}>Easy ones first</button>
      <button type="button" aria-pressed={isHeld} className={pill} onClick={to(true)}>Held still</button>
    </div>
  )
}

export function PairsShelf({ results, onRemove, onClose }: { results: PairsResult[]; onRemove: (id: string) => void; onClose: () => void }) {
  return (
    <Sheet label="Practice" isBlack onClose={onClose}>
      <div className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}>
        <WhatToPractise now="pairs" onStay={onClose} />
        <PairsWays isHeld={false} onStay={onClose} />
      </div>
      <section aria-label="Results"><ResultList results={results} nouns={['cube', 'cubes']} read={read} sums={sums} line={line} onRemove={onRemove} /></section>
      <section aria-label="With the cube" className={css({ fontSize: 'sm', lineHeight: '1.5', color: 'onBodyDim' })}>
        <p>A pair is easy when its corner and its edge are both on top. A stuck piece often comes free while you do the easy ones.</p>
        <p>Any side four times: next. Four times back: again, or the easy pair you passed by while this cube is untouched.</p>
        <p>Drag the cube, or press up, down, comma or period, to see its back.</p>
      </section>
      <a href={routeHref({ section: 'train', detail: 'more' })} className={plain}>Other trainers</a>
    </Sheet>
  )
}
