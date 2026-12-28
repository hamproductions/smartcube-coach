import { useMemo, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { caseInWords, caseTitle } from '../../../domain/caseTitle'
import { NO_FILTER, inOrder, inWords, isSame, narrow, type Filtered } from '../../../domain/resultFilter'
import { FilterBar, type QuickChoice } from '../../ui/FilterBar'
import { DASH } from '../../ui/Page'
import { CasePicture } from '../../ui/CaseTag'
import { CASE_SETS, matchesSet, type CaseSet } from '../cases/catalogue'
import { seconds } from '../cases/hooks'
import { main, plain } from './look'
import { averages, byCase, type CaseRun, type RemoteResult } from './savedResults'

const SHOWN = 60
const SLOWEST = 5
const heading = css({ fontSize: 'sm', fontWeight: 'semibold', color: 'onBodyDim' })
const number = css({ fontVariantNumeric: 'tabular-nums' })
const day = (at?: number) => at === undefined ? '' : new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

type Props = {
  /** The set being practised, which is what is shown until something else is asked for. */
  set: CaseSet
  /** Every result of every set, oldest first. */
  results: RemoteResult[]
  runs: CaseRun[]
  onPractise: (caseIds: string[], set: CaseSet) => void
  onRemove: (id: string) => void
}

const QUICK: QuickChoice[] = [{ label: 'Missed', patch: { outcome: 'missed' } }, { label: 'Slowest', patch: { order: 'cases' } }]
const read = (result: RemoteResult): Filtered => ({ at: result.at, ms: result.turnMs, isMissed: !result.success, caseId: result.record.id })
const isIn = (set: CaseSet) => (result: RemoteResult) => matchesSet(result.record, set)

/** Everything done, on this device and those it shares with. */
export function Results({ set, results, runs, onPractise, onRemove }: Props) {
  const [filter, setFilter] = useState(NO_FILTER)
  const [shown, setShown] = useState(set)
  const sets = useMemo(() => CASE_SETS.filter((name) => name === set || results.some(isIn(name))), [results, set])
  const found = useMemo(() => narrow(results.filter(isIn(shown)), read, filter, Date.now()), [results, shown, filter])
  const solved = found.filter((result) => result.success).length
  if (!results.length) return <p className={css({ color: 'onBodyDim', fontSize: 'sm', lineHeight: '1.5' })}>Nothing done in {set} yet. Every case you turn is saved and shown here.</p>
  const only = filter.caseId ? found[0]?.record ?? results.find((result) => result.record.id === filter.caseId)?.record : undefined
  const words = inWords(found.length, [`${shown} case`, `${shown} cases`], filter, only && (caseTitle(only.name) || 'this one'))
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}>
      <FilterBar filter={filter} none={NO_FILTER} words={words} isBlack quick={QUICK} sets={{ all: sets, shown, own: set, onPick: (next) => setShown(next as CaseSet) }} onChange={setFilter} />
      {only && <CasePicture record={only} size={72} />}
      <table className={cx(number, css({ w: 'full', fontSize: 'md', borderCollapse: 'collapse', '& td, & th': { textAlign: 'right', py: '1' }, '& th:first-child, & td:first-child': { textAlign: 'left' } }))}>
        <thead><tr className={heading}><th className={css({ fontWeight: 'semibold' })}>{solved} of {found.length} solved</th><th className={css({ fontWeight: 'medium' })}>Now</th><th className={css({ fontWeight: 'medium' })}>Best</th></tr></thead>
        <tbody>
          {averages(found).filter((row) => row.count === 1 || solved >= row.count).map((row) => (
            <tr key={row.count}>
              <td className={css({ color: 'onBodyDim' })}>{row.count === 1 ? 'Time' : `Average of ${row.count}`}</td>
              <td className={css({ fontWeight: 'bold' })}>{seconds(row.now) || DASH}</td>
              <td className={css({ color: 'onBodyDim' })}>{seconds(row.best) || DASH}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {runs.length > 0 && shown === set && isSame(filter, NO_FILTER) && <Runs runs={runs} />}
      {filter.order === 'cases'
        ? <Cases results={found} onPractise={(ids) => onPractise(ids, shown)} />
        : <Latest results={inOrder([...found].reverse(), read, filter.order)} onRemove={onRemove} onOnly={(caseId) => setFilter({ ...filter, caseId: filter.caseId === caseId ? '' : caseId })} />}
    </div>
  )
}

function Runs({ runs }: { runs: CaseRun[] }) {
  return (
    <section aria-label="Time attacks" className={css({ display: 'flex', flexDirection: 'column', gap: '1' })}>
      <h3 className={heading}>Time attacks</h3>
      <ul className={cx(number, css({ listStyle: 'none', m: '0', p: '0' }))}>
        {runs.slice(0, 5).map((run) => <li key={run.id} className={css({ display: 'flex', gap: '3', py: '1' })}><strong className={css({ minW: '4.5rem' })}>{seconds(run.totalMs)}</strong><span className={css({ color: 'onBodyDim' })}>{run.solved} of {run.cases}</span><span className={css({ ml: 'auto', color: 'onBodyDim' })}>{day(run.at)}</span></li>)}
      </ul>
    </section>
  )
}

const row = css({ display: 'grid', gridTemplateColumns: '44px minmax(0, 1fr) auto', alignItems: 'center', columnGap: '3', minH: '52px', borderBottomWidth: '1px', borderColor: 'key' })

function Latest({ results, onRemove, onOnly }: { results: RemoteResult[]; onRemove: (id: string) => void; onOnly: (caseId: string) => void }) {
  const [asked, setAsked] = useState<string>()
  return (
    <ul aria-label="Results, one by one" className={css({ listStyle: 'none', m: '0', p: '0' })}>
      {results.slice(0, SHOWN).map((result) => (
        <li key={result.id} className={cx(row, number)}>
          <button type="button" aria-label={`Only ${caseInWords(result.record)}`} onClick={() => onOnly(result.record.id)} className={css({ cursor: 'pointer', borderRadius: '6px', _focusVisible: { outline: '3px solid', outlineColor: 'onBody' } })}><CasePicture record={result.record} size={44} silent /></button>
          <span className={css({ minW: '0', display: 'flex', flexDirection: 'column' })}>
            <span className={css({ truncate: true, fontSize: 'sm' })}>{caseTitle(result.record.name)}</span>
            {result.lookMs !== undefined && <span className={css({ fontSize: 'xs', color: 'onBodyDim' })}>look {seconds(result.lookMs)}</span>}
          </span>
          <button type="button" aria-label={asked === result.id ? 'Delete this result' : `${result.success ? seconds(result.turnMs) : 'Missed'}, delete`} className={cx(plain, css({ px: '3', fontSize: 'md' }), asked === result.id ? css({ bg: 'stop', color: 'body', _hover: { bg: 'stop' } }) : css({ bg: 'transparent' }, !result.success && { color: 'stop' }))} onClick={() => asked === result.id ? onRemove(result.id) : setAsked(result.id)} onBlur={() => setAsked(undefined)}>
            {asked === result.id ? 'Delete' : result.success ? seconds(result.turnMs) : 'Missed'}
          </button>
        </li>
      ))}
    </ul>
  )
}

function Cases({ results, onPractise }: { results: RemoteResult[]; onPractise: (caseIds: string[]) => void }) {
  const cases = byCase(results)
  if (!cases.length) return null
  return (
    <>
      <button type="button" className={main} onClick={() => onPractise(cases.slice(0, SLOWEST).map((entry) => entry.record.id))}>
        {cases.length > 1 ? `Practise the slowest ${Math.min(SLOWEST, cases.length)}` : 'Practise this one'}
      </button>
      <ul aria-label="Slowest cases" className={css({ listStyle: 'none', m: '0', p: '0' })}>
        {cases.map(({ record, tries, solved, lookMs, turnMs }) => (
          <li key={record.id} className={css({ borderBottomWidth: '1px', borderColor: 'key' })}>
            <button type="button" aria-label={`Practise ${caseInWords(record)}`} onClick={() => onPractise([record.id])} className={cx(row, number, css({ w: 'full', textAlign: 'left', cursor: 'pointer', color: 'onBody', borderBottomWidth: '0', _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' } }))}>
              <CasePicture record={record} size={44} silent />
              <span className={css({ minW: '0', display: 'flex', flexDirection: 'column' })}>
                <span className={css({ truncate: true, fontSize: 'sm' })}>{caseTitle(record.name)}</span>
                <span className={css({ fontSize: 'xs', color: 'onBodyDim' })}>{lookMs === undefined ? '' : `look ${seconds(lookMs)}, `}{solved} of {tries}</span>
              </span>
              <strong className={css({ px: '3' })}>{seconds(turnMs) || 'Missed'}</strong>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
