import { useMemo, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { CROSS_TURNS, isClean, isInOneGo, type CrossResult } from '../../../coaching/crossDrill'
import { NO_FILTER, inOrder, inWords, narrow, type Filtered } from '../../../domain/resultFilter'
import { routeHref } from '../../../app/route'
import { FilterBar, type QuickChoice } from '../../ui/FilterBar'
import { DASH } from '../../ui/Page'
import { Sheet } from '../../ui/Sheet'
import { seconds } from '../cases/hooks'
import { pill, plain } from './look'
import { WhatToPractise } from './WhatToPractise'

const SHOWN = 60
const QUICK: QuickChoice[] = [{ label: 'Missed', patch: { outcome: 'missed' } }, { label: 'Best first', patch: { order: 'fastest' } }]
const read = (result: CrossResult): Filtered => ({ at: result.at, ms: result.ms + (result.pair?.ms ?? 0), isMissed: !result.isDone })
const dim = css({ color: 'onBodyDim' })
const heading = css({ fontSize: 'sm', fontWeight: 'semibold', color: 'onBodyDim' })
const mean = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : undefined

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
      <section aria-label="Results"><Crosses withPair={withPair} results={results} onRemove={onRemove} /></section>
      <section aria-label="With the cube" className={css({ fontSize: 'sm', lineHeight: '1.5', color: 'onBodyDim' })}>
        <p>{withPair ? 'Three in one go and straight into the pair: the next cross takes a turn more.' : 'Three in one go in a row: the next one takes a turn more.'}</p>
        {withPair && <p>The cube shows itself once the cross is in.</p>}
        <p>Any side four times: next. Four times back: again, or the one before while this one is untouched.</p>
        <p>Tap the cube to see the shortest way. Drag it, or press up, down, comma or period, to see its back.</p>
      </section>
      <a href={routeHref({ section: 'train', detail: 'more' })} className={plain}>Other trainers</a>
    </Sheet>
  )
}

function Crosses({ results, withPair, onRemove }: { withPair: boolean; results: CrossResult[]; onRemove: (id: string) => void }) {
  const [filter, setFilter] = useState(NO_FILTER)
  const [asked, setAsked] = useState<string>()
  const found = useMemo(() => narrow(results, read, filter, Date.now()), [results, filter])
  if (!results.length) return <p className={css({ color: 'onBodyDim', fontSize: 'sm', lineHeight: '1.5' })}>No cross done yet. Every one you turn is saved and shown here.</p>
  const clean = found.filter(isInOneGo)
  const listed = inOrder([...found].reverse(), read, filter.order)
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '4', fontVariantNumeric: 'tabular-nums' })}>
      <FilterBar filter={filter} none={NO_FILTER} words={inWords(found.length, ['cross', 'crosses'], filter)} isBlack quick={QUICK} onChange={setFilter} />
      <dl className={css({ display: 'grid', gridTemplateColumns: '1fr auto', rowGap: '1', '& dd': { fontWeight: 'bold', textAlign: 'right' } })}>
        <dt className={dim}>In one go</dt><dd>{clean.length} of {found.length}</dd>
        {withPair && <><dt className={dim}>Straight into the pair</dt><dd>{found.filter((result) => isClean(result)).length} of {found.length}</dd></>}
        {withPair && <><dt className={dim}>From the cross to the first side</dt><dd>{seconds(mean(found.flatMap(({ pair }) => (pair?.isDone ? [pair.sideMs] : [])))) || DASH}</dd></>}
        <dt className={dim}>Turns more than needed</dt><dd>{mean(found.filter((result) => result.isDone).map((result) => result.turns - result.need))?.toFixed(1) ?? DASH}</dd>
        <dt className={dim}>Time in one go</dt><dd>{seconds(mean(clean.map((result) => result.ms))) || DASH}</dd>
        <dt className={dim}>Look before it</dt><dd>{seconds(mean(clean.map((result) => result.lookMs))) || DASH}</dd>
      </dl>
      <ul aria-label="Crosses, one by one" className={css({ listStyle: 'none', m: '0', p: '0' })}>
        {listed.slice(0, SHOWN).map((result) => (
          <li key={result.id} className={css({ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', gap: '3', minH: '52px', borderBottomWidth: '1px', borderColor: 'key' })}>
            <span className={css({ fontSize: 'sm' })}>{result.isDone ? isInOneGo(result) ? 'In one go' : `${result.stops} ${result.stops === 1 ? 'stop' : 'stops'}` : result.edges === 4 ? 'Bottom not turned back' : `${result.edges} of 4 in`}<span className={css({ display: 'block', fontSize: 'xs', color: 'onBodyDim' })}>{result.isDone ? `${result.turns} turns, ${result.need} needed` : `${result.need} needed`}, look {seconds(result.lookMs)}{result.pair ? result.pair.isDone ? `, to the pair ${seconds(result.pair.sideMs)}` : ', pair left' : ''}</span></span>
            <button type="button" aria-label={asked === result.id ? 'Delete this cross' : `${result.isDone ? seconds(result.ms + (result.pair?.ms ?? 0)) : 'Missed'}, delete`} className={cx(plain, css({ px: '3', fontSize: 'md' }), asked === result.id ? css({ bg: 'stop', color: 'body', _hover: { bg: 'stop' } }) : css({ bg: 'transparent' }, !result.isDone && { color: 'stop' }))} onClick={() => asked === result.id ? onRemove(result.id) : setAsked(result.id)} onBlur={() => setAsked(undefined)}>
              {asked === result.id ? 'Delete' : result.isDone ? seconds(result.ms + (result.pair?.ms ?? 0)) : 'Missed'}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
