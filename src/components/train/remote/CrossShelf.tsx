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
    ['Extra moves', mean(found.filter((result) => result.isDone).map((result) => result.turns - result.need))?.toFixed(1)],
    ['Time when done in one go', seconds(mean(inOneGo.map((result) => result.ms)))],
    ['Inspection', seconds(mean(inOneGo.map((result) => result.lookMs)))]
  ]
}
const sumsWithPair = (found: CrossResult[]): Array<[string, string | undefined]> => {
  const [inOneGo, ...rest] = sums(found)
  return [inOneGo, ['Straight into the pair', `${found.filter(isClean).length} of ${found.length}`], ['Pause after the cross', seconds(mean(found.flatMap(({ pair }) => (pair?.isDone ? [pair.sideMs] : []))))], ...rest]
}
const line = (result: CrossResult) => ({
  title: result.isDone ? isInOneGo(result) ? 'In one go' : `${result.stops} ${result.stops === 1 ? 'stop' : 'stops'}` : result.edges === 4 ? 'Bottom layer not lined up' : `${result.edges} of 4 solved`,
  detail: `${result.isDone ? `${result.turns} turns, ${result.need} needed` : `${result.need} needed`}, look ${seconds(result.lookMs)}${result.pair ? result.pair.isDone ? `, to the pair ${seconds(result.pair.sideMs)}` : ', pair left' : ''}`
})

export function CrossShelf({ turns, withPair, results, onTurns, onGoal, onRemove, onClose }: { turns?: number; withPair: boolean; results: CrossResult[]; onTurns: (turns?: number) => void; onGoal: (withPair: boolean) => void; onRemove: (id: string) => void; onClose: () => void }) {
  return (
    <Sheet label="Practice" isBlack onClose={onClose}>
      <div className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}>
        <WhatToPractise now="cross" onStay={onClose} />
        <div role="group" aria-label="How far" className={css({ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2' })}>
          <button type="button" aria-pressed={!withPair} className={pill} onClick={() => onGoal(false)}>Cross only</button>
          <button type="button" aria-pressed={withPair} className={pill} onClick={() => onGoal(true)}>Cross and first pair</button>
        </div>
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '2' })}>
          <h3 id="cross-turns" className={heading}>{withPair ? 'Moves in the cross' : 'Moves needed'}</h3>
          <div role="group" aria-labelledby="cross-turns" className={css({ display: 'flex', gap: '1.5', '& > *': { flex: '1 1 auto', px: '0' } })}>
            <button type="button" aria-pressed={turns === undefined} className={pill} style={{ flexBasis: '4.5rem' }} onClick={() => onTurns(undefined)}>Automatic</button>
            {CROSS_TURNS.map((count) => <button key={count} type="button" aria-pressed={turns === count} className={pill} onClick={() => onTurns(count)}>{count}</button>)}
          </div>
        </div>
      </div>
      <section aria-label="Results"><ResultList results={results} nouns={['cross', 'crosses']} read={read} sums={withPair ? sumsWithPair : sums} line={line} onRemove={onRemove} /></section>
      <section aria-label="Cube controls" className={css({ fontSize: 'sm', lineHeight: '1.5', color: 'onBodyDim' })}>
        <p>{withPair ? 'Solve three crosses without pausing, each straight into the pair, and the next cross will need one more move.' : 'Solve three crosses in a row without pausing, and the next one will need one more move.'}</p>
        {withPair && <p>The cube reappears once the cross is solved.</p>}
        <p>Turn any side clockwise four times for the next cross, or anticlockwise four times to repeat it. If you have not started, turning anticlockwise goes to the previous cross and then shows its shortest solution.</p>
        <p>Tap the cube to see the shortest solution. Drag it, or press up, down, comma or full stop, to see the back.</p>
      </section>
      <a href={routeHref({ section: 'train', detail: 'more' })} className={plain}>Other trainers</a>
    </Sheet>
  )
}
