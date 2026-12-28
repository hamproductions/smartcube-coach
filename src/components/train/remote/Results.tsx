import { useEffect, useRef, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { caseInWords, caseTitle } from '../../../domain/caseTitle'
import { DASH } from '../../ui/Page'
import { CasePicture } from '../../ui/CaseTag'
import { seconds } from '../cases/hooks'
import { main, pill, plain } from './look'
import { averages, byCase, type CaseRun, type RemoteResult } from './savedResults'

const SHOWN = 60
const SLOWEST = 5
const heading = css({ fontSize: 'sm', fontWeight: 'semibold', color: 'onBodyDim' })
const number = css({ fontVariantNumeric: 'tabular-nums' })
const day = (at?: number) => at === undefined ? '' : new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

type Props = {
  set: string
  results: RemoteResult[]
  runs: CaseRun[]
  onPractise: (caseIds: string[]) => void
  onRemove: (id: string) => void
}

/** Everything done in this set, on this device and those it shares with. */
export function Results({ set, results, runs, onPractise, onRemove }: Props) {
  const [view, setView] = useState<'latest' | 'cases'>('latest')
  const solved = results.filter((result) => result.success).length
  if (!results.length) return <p className={css({ color: 'onBodyDim', fontSize: 'sm', lineHeight: '1.5' })}>Nothing done in {set} yet. Every case you turn is saved and shown here.</p>
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '4' })}>
      <table className={cx(number, css({ w: 'full', fontSize: 'md', borderCollapse: 'collapse', '& td, & th': { textAlign: 'right', py: '1' }, '& th:first-child, & td:first-child': { textAlign: 'left' } }))}>
        <thead><tr className={heading}><th className={css({ fontWeight: 'semibold' })}>{solved} of {results.length} solved</th><th className={css({ fontWeight: 'medium' })}>Now</th><th className={css({ fontWeight: 'medium' })}>Best</th></tr></thead>
        <tbody>
          {averages(results).filter((row) => row.count === 1 || solved >= row.count).map((row) => (
            <tr key={row.count}>
              <td className={css({ color: 'onBodyDim' })}>{row.count === 1 ? 'Time' : `Average of ${row.count}`}</td>
              <td className={css({ fontWeight: 'bold' })}>{seconds(row.now) || DASH}</td>
              <td className={css({ color: 'onBodyDim' })}>{seconds(row.best) || DASH}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {runs.length > 0 && <Runs runs={runs} />}

      <div role="group" aria-label="Show" className={css({ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5' })}>
        <button type="button" aria-pressed={view === 'latest'} className={pill} onClick={() => setView('latest')}>Latest</button>
        <button type="button" aria-pressed={view === 'cases'} className={pill} onClick={() => setView('cases')}>Slowest cases</button>
      </div>
      {view === 'latest' ? <Latest results={results} onRemove={onRemove} /> : <Cases results={results} onPractise={onPractise} />}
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

function Latest({ results, onRemove }: { results: RemoteResult[]; onRemove: (id: string) => void }) {
  const [asked, setAsked] = useState<string>()
  return (
    <ul aria-label="Latest" className={css({ listStyle: 'none', m: '0', p: '0' })}>
      {[...results].reverse().slice(0, SHOWN).map((result) => (
        <li key={result.id} className={cx(row, number)}>
          <CasePicture record={result.record} size={44} silent={Boolean(caseTitle(result.record.name))} />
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

const hasDialogs = () => typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function'

/** The same results over the whole page, where there is no room beside the cube. */
export function ResultsSheet({ onClose, ...props }: Props & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (hasDialogs()) dialog.current?.showModal() }, [])
  return (
    <dialog ref={dialog} open={!hasDialogs() || undefined} aria-label="Results" onClose={onClose} className={css({ position: 'fixed', inset: '0', w: 'full', h: 'full', maxW: 'none', maxH: 'none', m: '0', p: '0', bg: 'body', color: 'onBody', border: 'none' })}>
      <div className={css({ h: 'full', display: 'flex', flexDirection: 'column', maxW: '640px', mx: 'auto', px: '4', pt: 'calc(env(safe-area-inset-top, 0px) + 12px)' })}>
        <header className={css({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: '0', pb: '3' })}>
          <h2 className={css({ fontSize: 'xl', fontWeight: 'heavy' })}>{props.set}</h2>
          <button type="button" className={plain} onClick={onClose}>Close</button>
        </header>
        <div className={css({ flex: '1', overflowY: 'auto', pb: 'calc(env(safe-area-inset-bottom, 0px) + 24px)' })}><Results {...props} /></div>
      </div>
    </dialog>
  )
}
