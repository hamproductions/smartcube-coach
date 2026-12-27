import { useState, type ReactNode } from 'react'
import { css, cx } from 'styled-system/css'
import { token } from 'styled-system/tokens'
import { StageKey } from '../solve/SolveCockpit'
import { solveSplits, stageDurationMs } from '../../domain/bottleneck'
import { buildInsights, type Insight } from '../../domain/coachInsights'
import { buildPrescription } from '../../domain/prescribe'
import { averageOf, bestAverageOf, bestSingle, effectiveSolveMs } from '../../domain/statistics'
import type { SolveRecord, StageRecord } from '../../domain/models'
import { routeHref } from '../../app/route'
import { trainerById } from '../train/trainers'
import { StageTrendChart, type StagePoint } from './StageTrendChart'
import { InsightCard } from './InsightCard'
import { DASH, PageHeader, plain, Section, card, mono, pageFrame, primaryButton, secondaryButton } from '../ui/Page'

const STAGES = [
  { key: 'cross', label: 'Cross', colour: '#ffffff', line: token.var('colors.lineCross') },
  { key: 'f2l', label: 'F2L', colour: '#12b65a', line: token.var('colors.lineF2l') },
  { key: 'oll', label: 'OLL', colour: '#ffd500', line: token.var('colors.lineOll') },
  { key: 'pll', label: 'PLL', colour: '#0b5bd3', line: token.var('colors.linePll') }
] as const

const AVERAGES = [5, 12, 50, 100] as const
const TREND_WINDOW = 50
const PAGE_SIZE = 50

export const INSIGHT_TRAINER: Record<string, string | undefined> = {
  'recognition-share': 'pair-tracking',
  'lookahead-collapse': 'pair-tracking',
  'pause-trigger': 'pair-tracking',
  'execution-health': 'pair-tracking',
  'move-efficiency': 'f2l-cube',
  'slot-not-separable': undefined
}

export function trainerForInsight(insight: { id: string; stage?: string }) {
  if (insight.id === 'move-efficiency' && insight.stage) {
    if (/^cross/i.test(insight.stage)) return trainerById('cross-plan')
    if (/^(oll|pll)/i.test(insight.stage)) return trainerById('cases')
  }
  return trainerById(INSIGHT_TRAINER[insight.id])
}

const seconds = (ms?: number) => ms === undefined ? DASH : (ms / 1000).toFixed(2)

const thRaw = css.raw({ px: { base: '2', md: '3' }, py: '2.5', textAlign: 'right', fontWeight: 'normal', fontSize: 'xs', color: 'inkVariant', whiteSpace: 'nowrap', fontFamily: 'sans' })
const tdRaw = css.raw({ px: { base: '2', md: '3' }, py: '2.5', textAlign: 'right', whiteSpace: 'nowrap' })
const th = css(thRaw)
const td = css(tdRaw)

export type CoachingHistoryProps = {
  solves: SolveRecord[]
  stages: StageRecord[]
  onOpenSolve(solveId: string): void
  /** Slow and one-handed solves get times and splits, but no advice. */
  isNormal?: boolean
  above?: ReactNode
}

export function CoachingHistory({ solves, stages, onOpenSolve, isNormal = true, above }: CoachingHistoryProps) {
  const ordered = [...solves].sort((left, right) => right.endedAt - left.endedAt)
  const stagesBySolve = new Map<string, StageRecord[]>()
  for (const stage of stages) stagesBySolve.set(stage.solveId, [...(stagesBySolve.get(stage.solveId) ?? []), stage])
  const insights = isNormal ? buildInsights(stages) : []
  const [shown, setShown] = useState(PAGE_SIZE)

  return (
    <div className={pageFrame}>
      <PageHeader title="Stats" description="Your averages, how each stage is trending, and what to practise next.">
        {ordered.length > 0 && <Averages solves={ordered} />}
      </PageHeader>
      {above}
      {ordered.length === 0 ? (
        <div className={cx(card, css({ p: { base: '5', md: '8' }, display: 'flex', flexDirection: 'column', gap: '3', alignItems: 'flex-start' }))}>
          <h2 className={css({ fontSize: 'xl', fontWeight: 'bold' })}>No solves yet</h2>
          <p className={css({ color: 'inkVariant', fontSize: 'sm', maxW: '60ch' })}>
            Do a solve on the Solve screen with your smart cube, or with the keyboard timer, and it shows up here. Stage splits and coaching need a smart cube solve.
          </p>
          <a href={routeHref({ section: 'solve' })} className={primaryButton}>Go to Solve</a>
        </div>
      ) : (
        <>
          <SolveTimes ordered={ordered} stagesBySolve={stagesBySolve} />
          <CfopSplit ordered={ordered} stagesBySolve={stagesBySolve} />
          <StageTrend ordered={ordered} stagesBySolve={stagesBySolve} />
          <TurnSpeed ordered={ordered} stagesBySolve={stagesBySolve} />
          {isNormal && <Coaching insights={insights} />}
          <Section
            id="history"
            title="Solve history"
            description="Select a solve to open its breakdown."
            action={<span className={cx(mono, css({ fontSize: 'xs', color: 'inkVariant' }))}>{ordered.length} solve{ordered.length === 1 ? '' : 's'}</span>}
          >
            <div className={cx(card, css({ overflowX: 'auto' }))}>
              <table className={css({ w: 'full', borderCollapse: 'collapse', fontSize: 'sm' })}>
                <thead>
                  <tr className={css({ borderBottomWidth: '1px', borderColor: 'floating' })}>
                    <th scope="col" className={css(thRaw, { textAlign: 'left' })}>#</th>
                    <th scope="col" className={css(thRaw, { textAlign: 'left' })}>Time</th>
                    <th scope="col" className={css(thRaw, { textAlign: 'left', display: { base: 'none', md: 'table-cell' } })}>Date</th>
                    {STAGES.map((stage) => <th key={stage.key} scope="col" className={th}>{stage.label}</th>)}
                  </tr>
                </thead>
                <tbody className={mono}>
                  {ordered.slice(0, shown).map((solve, position) => {
                    const splits = solveSplits(solve.id, stagesBySolve.get(solve.id) ?? [])
                    const number = ordered.length - position
                    const time = solve.penalty === 'dnf' ? 'DNF' : seconds(effectiveSolveMs(solve))
                    return (
                      <tr
                        key={solve.id}
                        onClick={() => onOpenSolve(solve.id)}
                        className={css({ borderBottomWidth: '1px', borderColor: 'floating', cursor: 'pointer', _last: { borderBottomWidth: '0' }, _hover: { bg: 'floating' } })}
                      >
                        <td className={css(tdRaw, { textAlign: 'left', color: 'inkVariant' })}>{number}</td>
                        <td className={css(tdRaw, { textAlign: 'left', py: '0' })}>
                          <button
                            type="button"
                            aria-label={`Open solve ${number}, ${time}${solve.penalty === '+2' ? ' including +2' : ''}`}
                            onClick={(event) => { event.stopPropagation(); onOpenSolve(solve.id) }}
                            className={css({
                              minH: '44px', px: '2', ml: '-2', borderRadius: 'control', cursor: 'pointer', color: 'ink', fontWeight: 'semibold',
                              _focusVisible: { outline: '3px solid', outlineColor: 'ink' }
                            })}
                          >{time}{solve.penalty === '+2' && <span className={css({ ml: '1', fontSize: 'xs', color: 'amber' })}>+2</span>}</button>
                        </td>
                        <td className={css(tdRaw, { textAlign: 'left', color: 'inkVariant', fontFamily: 'sans', display: { base: 'none', md: 'table-cell' } })}>
                          {new Date(solve.endedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </td>
                        {STAGES.map((stage) => <td key={stage.key} className={cx(td, css({ color: 'inkVariant' }))}>{seconds(splits[stage.key])}</td>)}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {ordered.length > shown && (
              <button type="button" onClick={() => setShown((count) => count + PAGE_SIZE)} className={cx(secondaryButton, css({ alignSelf: 'flex-start' }))}>
                Show {Math.min(PAGE_SIZE, ordered.length - shown)} more
              </button>
            )}
          </Section>
        </>
      )}
    </div>
  )
}

function Averages({ solves }: { solves: SolveRecord[] }) {
  const latest = solves[0]
  const columns = [
    { label: 'Single', now: latest ? (latest.penalty === 'dnf' ? 'DNF' : seconds(effectiveSolveMs(latest))) : DASH, best: seconds(bestSingle(solves)) },
    ...AVERAGES.map((count) => ({ label: `ao${count}`, now: seconds(averageOf(solves, count)), best: seconds(bestAverageOf(solves, count)) }))
  ]
  return (
    <section aria-label="Averages" className={css({ pt: '4', overflowX: 'auto' })}>
      <table className={css({ w: 'full', minW: { md: '44rem' }, borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums', textAlign: 'left' })}>
        <thead>
          <tr className={css({ display: { base: 'none', md: 'table-row' } })}>{columns.map((column) => <th key={column.label} scope="col" className={css({ fontSize: 'md', fontWeight: 'semibold', pb: '1' })}>{column.label}</th>)}</tr>
        </thead>
        <tbody>
          <tr className={css({ display: { base: 'grid', md: 'table-row' }, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', rowGap: '4' })}>
            {columns.map((column) => (
              <td key={column.label} className={css({ display: { base: 'block', md: 'table-cell' }, verticalAlign: 'top', pr: '4' })}>
                <span className={css({ display: { base: 'block', md: 'none' }, fontSize: 'sm', fontWeight: 'semibold' })}>{column.label}</span>
                <strong className={css({ display: 'block', fontSize: { base: '40px', md: 'clamp(40px, 4.6vw, 68px)' }, lineHeight: '1', fontWeight: 'heavy', letterSpacing: '-0.04em' })}>{column.now}</strong>
                <span className={css({ display: 'block', pt: '1.5', fontSize: 'sm' })}>best {column.best}</span>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </section>
  )
}

function measuredSolves(ordered: SolveRecord[], stagesBySolve: Map<string, StageRecord[]>) {
  return ordered.filter((solve) => solve.penalty !== 'dnf' && (stagesBySolve.get(solve.id)?.some((stage) => stageDurationMs(stage) > 0) ?? false))
}

const sum = (values: Array<number | undefined>) => values.reduce<number>((total, value) => total + (value ?? 0), 0)

function SolveTimes({ ordered, stagesBySolve }: { ordered: SolveRecord[]; stagesBySolve: Map<string, StageRecord[]> }) {
  const points: StagePoint[] = measuredSolves(ordered, stagesBySolve).slice(0, TREND_WINDOW).reverse().map((solve) => {
    const own = stagesBySolve.get(solve.id) ?? []
    return { solveId: solve.id, values: [effectiveSolveMs(solve), sum(own.map((stage) => stage.recognitionMs)), sum(own.map((stage) => stage.executionMs))] }
  })
  if (points.length < 2) return null
  return (
    <Section id="solve-times" title="Solve times" description={`Total time split into looking and turning, over your last ${points.length} smart cube solves.`}>
      <div className={cx(card, css({ p: { base: '4', md: '6' } }))}>
        <StageTrendChart title="Total, recognition and execution time per solve" series={[{ label: 'Total', colour: token.var('colors.ink') }, { label: 'Recognition', colour: token.var('colors.look') }, { label: 'Execution', colour: token.var('colors.turn') }]} points={points} />
      </div>
    </Section>
  )
}

function CfopSplit({ ordered, stagesBySolve }: { ordered: SolveRecord[]; stagesBySolve: Map<string, StageRecord[]> }) {
  const recent = measuredSolves(ordered, stagesBySolve).slice(0, TREND_WINDOW)
  if (recent.length < 3) return null
  const splits = recent.map((solve) => ({ total: effectiveSolveMs(solve) ?? 0, splits: solveSplits(solve.id, stagesBySolve.get(solve.id) ?? []) }))
  const fastest = [...splits].sort((left, right) => left.total - right.total).slice(0, Math.max(1, Math.ceil(splits.length / 5)))
  const average = (rows: typeof splits, key: typeof STAGES[number]['key']) => {
    const values = rows.map((row) => row.splits[key]).filter((value): value is number => value !== undefined)
    return values.length ? values.reduce((total, value) => total + value, 0) / values.length : undefined
  }
  const rows = STAGES.map((stage) => ({ ...stage, mine: average(splits, stage.key), goal: average(fastest, stage.key) }))
  const total = sum(rows.map((row) => row.mine))
  return (
    <Section id="split" title="Average CFOP split" description={`Your average over the last ${recent.length} smart cube solves. Goal is the same stage in your fastest ${fastest.length} of them.`}>
      <div className={cx(card, css({ p: { base: '4', md: '6' }, display: 'flex', flexDirection: 'column', gap: '5' }))}>
        <div aria-hidden className={css({ display: 'flex', h: '10', p: '5px', gap: '4px', bg: 'body', borderRadius: 'sticker' })}>
          {rows.map((row) => <span key={row.key} className={css({ borderRadius: '8px' })} style={{ flexGrow: row.mine ?? 0, background: row.colour }} />)}
        </div>
        <ul className={css({ display: 'grid', gap: '3', gridTemplateColumns: { base: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' }, listStyle: 'none', m: '0', p: '0' })}>
          {rows.map((row) => {
            const delta = row.mine !== undefined && row.goal !== undefined ? row.mine - row.goal : undefined
            return (
              <li key={row.key} className={css({ bg: 'surface', borderRadius: 'control', p: '4', display: 'flex', flexDirection: 'column', gap: '1.5' })}>
                <span className={css({ display: 'flex', alignItems: 'center', gap: '2', fontSize: 'sm', fontWeight: 'semibold' })}>
                  <StageKey colour={row.colour} />
                  {row.label}{row.mine !== undefined && total > 0 ? `, ${Math.round((row.mine / total) * 100)}%` : ''}
                </span>
                <span className={cx(mono, css({ fontSize: '2xl', lineHeight: '1.1', fontWeight: 'heavy' }))}>{seconds(row.mine)}</span>
                <span className={cx(mono, css({ fontSize: 'sm', color: 'inkVariant' }))}>
                  Goal {seconds(row.goal)}
                  {delta !== undefined && <span className={css({ ml: '1.5', color: delta > 50 ? 'error' : 'good' })}>{delta > 50 ? `+${seconds(delta)}` : 'on goal'}</span>}
                </span>
              </li>
            )
          })}
        </ul>
        {(() => {
          const worst = [...rows].filter((row) => row.mine !== undefined && row.goal !== undefined).sort((left, right) => (right.mine! - right.goal!) - (left.mine! - left.goal!))[0]
          return worst && worst.mine! - worst.goal! > 50 ? (
            <p className={css({ fontSize: 'sm', color: 'inkVariant' })}>
              <strong className={css({ color: 'ink' })}>{worst.label}</strong> has the biggest gap: your fast solves do it {seconds(worst.mine! - worst.goal!)}s quicker than your average. That is where steady practice pays most.
            </p>
          ) : null
        })()}
      </div>
    </Section>
  )
}

function TurnSpeed({ ordered, stagesBySolve }: { ordered: SolveRecord[]; stagesBySolve: Map<string, StageRecord[]> }) {
  const points: StagePoint[] = measuredSolves(ordered, stagesBySolve).slice(0, TREND_WINDOW).reverse().map((solve) => {
    const own = stagesBySolve.get(solve.id) ?? []
    const turns = sum(own.map((stage) => stage.moveCount))
    const execution = sum(own.map((stage) => stage.executionMs))
    const time = effectiveSolveMs(solve) ?? 0
    return { solveId: solve.id, values: [time > 0 ? (turns / (time / 1000)) * 1000 : undefined, execution > 0 ? (turns / (execution / 1000)) * 1000 : undefined] }
  })
  if (points.length < 2) return null
  return (
    <Section id="tps" title="Turn speed" description="Turns per second over the whole solve, and while actually turning (pauses and recognition removed).">
      <div className={cx(card, css({ p: { base: '4', md: '6' } }))}>
        <StageTrendChart title="Turns per second per solve" suffix=" tps" higherIsBetter series={[{ label: 'Overall', colour: token.var('colors.ink') }, { label: 'While turning', colour: token.var('colors.turn') }]} points={points} />
      </div>
    </Section>
  )
}

function StageTrend({ ordered, stagesBySolve }: { ordered: SolveRecord[]; stagesBySolve: Map<string, StageRecord[]> }) {
  const points: StagePoint[] = ordered
    .filter((solve) => (stagesBySolve.get(solve.id)?.some((stage) => stageDurationMs(stage) > 0)) ?? false)
    .slice(0, TREND_WINDOW)
    .reverse()
    .map((solve) => {
      const splits = solveSplits(solve.id, stagesBySolve.get(solve.id) ?? [])
      return { solveId: solve.id, values: STAGES.map((stage) => splits[stage.key]) }
    })
  return (
    <Section id="trend" title="Which stage is getting faster?" description={points.length > 1 ? `Time per stage over your last ${points.length} smart cube solves, oldest on the left.` : 'Time per stage over your recent smart cube solves.'}>
      {points.length < 2 ? (
        <p className={css({ color: 'inkVariant', fontSize: 'sm' })}>
          {points.length === 0 ? 'No stage timings yet.' : 'One solve has stage timings.'} The trend needs at least two smart cube solves; keyboard solves have no stages.
        </p>
      ) : (
        <div className={cx(card, css({ p: { base: '4', md: '6' } }))}>
          <StageTrendChart title="Time per CFOP stage across recent solves" series={STAGES.map(({ label, line }) => ({ label, colour: line }))} points={points} />
        </div>
      )}
    </Section>
  )
}

function Coaching({ insights }: { insights: Insight[] }) {
  const [openPlan, setOpenPlan] = useState<string>()
  return (
    <Section id="coach" title="What to work on" description="Read from your stage timings. Biggest time saving first.">
      {insights.length === 0 ? (
        <p className={css({ color: 'inkVariant', fontSize: 'sm' })}>
          Nothing to report yet. The coach reads stage timings, so it needs smart cube solves, and it only names a habit once it repeats across solves.
        </p>
      ) : (
        <ol className={css({ display: 'flex', flexDirection: 'column', gap: '3', listStyle: 'none', m: '0', p: '0' })}>
          {insights.map((insight) => {
            const plan = insight.finding ? buildPrescription(insight.finding) : undefined
            return (
              <li key={insight.id} className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}>
                <InsightCard
                  insight={{ ...insight, trainer: insight.trainer ?? trainerForInsight(insight)?.id }}
                  extra={plan && (
                    <button type="button" aria-expanded={openPlan === insight.id} onClick={() => setOpenPlan((current) => current === insight.id ? undefined : insight.id)} className={secondaryButton}>
                      {openPlan === insight.id ? 'Hide plan' : 'Show plan'}
                    </button>
                  )}
                />
                {plan && openPlan === insight.id && (
                  <div className={cx(card, css({ p: { base: '4', md: '5' }, display: 'flex', flexDirection: 'column', gap: '3' }))}>
                    <div className={css({ display: 'flex', gap: '3', alignItems: 'baseline', flexWrap: 'wrap' })}>
                      <h4 className={css({ fontSize: 'sm', fontWeight: 'semibold' })}>{plan.title}</h4>
                      <span className={cx(mono, css({ fontSize: 'xs', color: 'inkVariant' }))}>{plan.duration}</span>
                    </div>
                    <ol className={css({ display: 'flex', flexDirection: 'column', gap: '2', listStyle: 'none', m: '0', p: '0' })}>
                      {plan.blocks.map((block, order) => (
                        <li key={block.label} className={css({ display: 'grid', gridTemplateColumns: '1.5rem 1fr', gap: '2', fontSize: 'sm', md: { gridTemplateColumns: '1.5rem 1fr auto auto', gap: '4' } })}>
                          <span className={cx(mono, css({ color: 'good' }))}>{order + 1}</span>
                          <span>{block.label}</span>
                          <span className={cx(mono, css({ color: 'inkVariant', fontSize: 'xs', gridColumn: { base: '2', md: 'auto' } }))}>{block.dose}</span>
                          <span className={cx(mono, css({ color: 'good', fontSize: 'xs', gridColumn: { base: '2', md: 'auto' } }))}>{block.target}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </Section>
  )
}
