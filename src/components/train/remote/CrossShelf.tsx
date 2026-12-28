import { css } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import { CROSS_TURNS, isClean, isInOneGo, type CrossResult } from '../../../coaching/crossDrill'
import type { Filtered } from '../../../domain/resultFilter'
import { Sheet } from '../../ui/Sheet'
import { seconds } from '../cases/hooks'
import { pill, plain } from './look'
import { ResultList, mean } from './ResultList'
import { WhatToPractise } from './WhatToPractise'

const total = (result: CrossResult) => result.ms + (result.pair?.ms ?? 0)
const read = (result: CrossResult): Filtered => ({ at: result.at, ms: total(result), isMissed: !result.isDone })
const heading = css({ fontSize: 'sm', fontWeight: 'semibold', color: 'onBodyDim' })

const sums = (found: CrossResult[]): Array<[string, string | undefined]> => {
  const inOneGo = found.filter(isInOneGo)
  return [
    ['In one go', `${inOneGo.length} of ${found.length}`],
    ['Turns more than needed', mean(found.filter((result) => result.isDone).map((result) => result.turns - result.need))?.toFixed(1)],
    ['Time in one go', seconds(mean(inOneGo.map((result) => result.ms)))],
    ['Look before it', seconds(mean(inOneGo.map((result) => result.lookMs)))]
  ]
}
const sumsWithPair = (found: CrossResult[]): Array<[string, string | undefined]> => {
  const [inOneGo, ...rest] = sums(found)
  return [inOneGo, ['Straight into the pair', `${found.filter(isClean).length} of ${found.length}`], ['From the cross to the first side', seconds(mean(found.flatMap(({ pair }) => (pair?.isDone ? [pair.sideMs] : []))))], ...rest]
}
const line = (result: CrossResult) => ({
  title: result.isDone ? isInOneGo(result) ? 'In one go' : `${result.stops} ${result.stops === 1 ? 'stop' : 'stops'}` : result.edges === 4 ? 'Bottom not turned back' : `${result.edges} of 4 in`,
  detail: `${result.isDone ? `${result.turns} turns, ${result.need} needed` : `${result.need} needed`}, look ${seconds(result.lookMs)}${result.pair ? result.pair.isDone ? `, to the pair ${seconds(result.pair.sideMs)}` : ', pair left' : ''}`
})

export function CrossShelf({ turns, withPair, results, onTurns, onGoal, onRemove, onClose }: { turns?: number; withPair: boolean; results: CrossResult[]; onTurns: (turns?: number) => void; onGoal: (withPair: boolean) => void; onRemove: (id: string) => void; onClose: () => void }) {
  return (
    <Sheet label="Practice" isBlack onClose={onClose}>
      <div className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}>
        <WhatToPractise now="cross" onStay={onClose} />
        <div role="group" aria-label="How far" className={css({ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2' })}>
          <button type="button" aria-pressed={!withPair} className={pill} onClick={() => onGoal(false)}>Cross alone</button>
          <button type="button" aria-pressed={withPair} className={pill} onClick={() => onGoal(true)}>And first pair</button>
        </div>
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '2' })}>
          <h3 id="cross-turns" className={heading}>{withPair ? 'Turns the cross takes' : 'Turns it takes'}</h3>
          <div role="group" aria-labelledby="cross-turns" className={css({ display: 'flex', gap: '1.5', '& > *': { flex: '1 1 auto', px: '0' } })}>
            <button type="button" aria-pressed={turns === undefined} className={pill} style={{ flexBasis: '4.5rem' }} onClick={() => onTurns(undefined)}>By itself</button>
            {CROSS_TURNS.map((count) => <button key={count} type="button" aria-pressed={turns === count} className={pill} onClick={() => onTurns(count)}>{count}</button>)}
          </div>
        </div>
      </div>
      <section aria-label="Results"><ResultList results={results} nouns={['cross', 'crosses']} read={read} sums={withPair ? sumsWithPair : sums} line={line} onRemove={onRemove} /></section>
      <section aria-label="With the cube" className={css({ fontSize: 'sm', lineHeight: '1.5', color: 'onBodyDim' })}>
        <p>{withPair ? 'Three in one go and straight into the pair: the next cross takes a turn more.' : 'Three in one go in a row: the next one takes a turn more.'}</p>
        {withPair && <p>The cube shows itself once the cross is in.</p>}
        <p>Any side four times: next. Four times back: again. On an untouched cross: the one before, and then its shortest way.</p>
        <p>Tap the cube to see the shortest way. Drag it, or press up, down, comma or period, to see its back.</p>
      </section>
      <a href={routeHref({ section: 'train', detail: 'more' })} className={plain}>Other trainers</a>
    </Sheet>
  )
}
