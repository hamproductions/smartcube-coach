import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { css, cx } from 'styled-system/css'
import { NO_FILTER, inOrder, inWords, narrow, type Filtered } from '../../../domain/resultFilter'
import { FilterBar, type QuickChoice } from '../../ui/FilterBar'
import { DASH } from '../../ui/Page'
import { seconds } from '../cases/hooks'
import { plain } from './look'

const SHOWN = 60
const QUICK: QuickChoice[] = [{ label: 'Missed', patch: { outcome: 'missed' } }, { label: 'Best first', patch: { order: 'fastest' } }]
export const mean = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : undefined)

/** Everything done in one drill: narrowed as in the other lists, summed up, and one by one with a way to delete. */
export function ResultList<T extends { id: string }>({ results, nouns, read, sums, line, onRemove }: {
  results: T[]
  nouns: [one: string, many: string]
  read: (result: T) => Filtered
  sums: (found: T[]) => Array<[label: string, value: string | undefined]>
  line: (result: T) => { title: ReactNode; detail: string }
  onRemove: (id: string) => void
}) {
  const [filter, setFilter] = useState(NO_FILTER)
  const [asked, setAsked] = useState<string>()
  const found = useMemo(() => narrow(results, read, filter, Date.now()), [results, read, filter])
  if (!results.length) return <p className={css({ color: 'onBodyDim', fontSize: 'sm', lineHeight: '1.5' })}>Nothing done yet. Every {nouns[0]} you try is saved and shown here.</p>
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '4', fontVariantNumeric: 'tabular-nums' })}>
      <FilterBar filter={filter} none={NO_FILTER} words={inWords(found.length, nouns, filter)} isBlack quick={QUICK} onChange={setFilter} />
      <dl className={css({ display: 'grid', gridTemplateColumns: '1fr auto', rowGap: '1', '& dt': { color: 'onBodyDim' }, '& dd': { fontWeight: 'bold', textAlign: 'right' } })}>
        {sums(found).map(([label, value]) => <Fragment key={label}><dt>{label}</dt><dd>{value || DASH}</dd></Fragment>)}
      </dl>
      <ul aria-label="One by one" className={css({ listStyle: 'none', m: '0', p: '0' })}>
        {inOrder([...found].reverse(), read, filter.order).slice(0, SHOWN).map((result) => {
          const { title, detail } = line(result)
          const { ms, isMissed } = read(result)
          const time = isMissed ? 'Missed' : seconds(ms)
          return (
            <li key={result.id} className={css({ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'center', gap: '3', minH: '52px', borderBottomWidth: '1px', borderColor: 'key' })}>
              <span className={css({ fontSize: 'sm' })}>{title}<span className={css({ display: 'block', fontSize: 'xs', color: 'onBodyDim' })}>{detail}</span></span>
              <button type="button" aria-label={asked === result.id ? 'Delete this one' : `${time}, delete`} className={cx(plain, css({ px: '3', fontSize: 'md' }), asked === result.id ? css({ bg: 'stop', color: 'body', _hover: { bg: 'stop' } }) : css({ bg: 'transparent' }, isMissed && { color: 'stop' }))} onClick={() => asked === result.id ? onRemove(result.id) : setAsked(result.id)} onBlur={() => setAsked(undefined)}>
                {asked === result.id ? 'Delete' : time}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
