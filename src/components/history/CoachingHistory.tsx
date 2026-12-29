import { memo, useMemo, useState, type ReactNode } from 'react'
import { css, cx } from 'styled-system/css'
import { token } from 'styled-system/tokens'
import { StageKey } from '../ui/StageKey'
import { solveSplits, stageDurationMs } from '../../domain/bottleneck'
import { paceOf } from '../../coaching/form'
import { insightsFrom } from '../../coaching/insights'
import type { Insight } from '../../domain/coachInsights'
import { buildPrescription } from '../../domain/prescribe'
import { averageOf, bestAverageOf, bestSingle, effectiveSolveMs } from '../../domain/statistics'
import type { SolveRecord, StageRecord } from '../../domain/models'
import { KINDS, kindOf } from '../../domain/solveKind'
import { routeHref } from '../../app/route'
import { lastLayerSet, trainerById } from '../train/trainers'
import { StageTrendChart, type StagePoint } from './StageTrendChart'
import { InsightCard } from './InsightCard'
import { DASH, OneThing, Section, Up, card, footKey, mono, plain, primaryButton, secondaryButton } from '../ui/Page'
import { Later } from '../ui/Later'
import { Sheet } from '../ui/Sheet'

const STAGES = [
  { key: 'cross', label: 'Cross', colour: '#ffffff', line: token.var('colors.lineCross') },
  { key: 'f2l', label: 'F2L', colour: '#12b65a', line: token.var('colors.lineF2l') },
  { key: 'oll', label: 'OLL', colour: '#ffd500', line: token.var('colors.lineOll') },
  { key: 'pll', label: 'PLL', colour: '#0b5bd3', line: token.var('colors.linePll') }
] as const

const AVERAGES = [5, 12, 50, 100] as const
const TREND_WINDOW = 50
/** The goal is the fastest fifth, and one lucky solve is no goal. */
const ENOUGH_FOR_A_GOAL = 12
const PAGE_SIZE = 50

export const INSIGHT_TRAINER: Record<string, string | undefined> = {
  'recognition-share': 'pair-tracking',
  'lookahead-collapse': 'pair-tracking',
  'move-efficiency': 'f2l-cube'
}

export function trainerForInsight(insight: { id: string; stage?: string }) {
  if (insight.id === 'move-efficiency' && insight.stage) {
    if (/^cross/i.test(insight.stage)) return trainerById('cross-plan')
    if (/^(oll|pll)/i.test(insight.stage)) return trainerById('cases')
  }
  return trainerById(INSIGHT_TRAINER[insight.id])
}

const seconds = (ms?: number) => ms === undefined ? DASH : (ms / 1000).toFixed(2)

const thRaw = css.raw({ px: '2', py: '2.5', textAlign: 'right', fontWeight: 'normal', fontSize: 'xs', color: 'inkVariant', whiteSpace: 'nowrap', fontFamily: 'sans' })
const tdRaw = css.raw({ px: '2', py: '2.5', textAlign: 'right', whiteSpace: 'nowrap' })
const th = css(thRaw)
const td = css(tdRaw)
const tall = <div className={css({ minH: '80dvh' })} />

export type CoachingHistoryProps = {
  solves: SolveRecord[]
  stages: StageRecord[]
  onOpenSolve(solveId: string): void
  /** Slow and one-handed solves get times and splits, but no advice. */
  isNormal?: boolean
  above?: ReactNode
}

/** One number, how it moves, where the time goes and what to do about it. Lists and charts wait behind two lines. */
export function CoachingHistory({ solves, stages, onOpenSolve, isNormal = true, above }: CoachingHistoryProps) {
  const ordered = useMemo(() => [...solves].sort((left, right) => right.endedAt - left.endedAt), [solves])
  const stagesBySolve = useMemo(() => {
    const groups = new Map<string, StageRecord[]>()
    for (const stage of stages) groups.set(stage.solveId, [...(groups.get(stage.solveId) ?? []), stage])
    return groups
  }, [stages])
  const insights = useMemo(() => (isNormal ? insightsFrom(solves, stages) : []), [isNormal, solves, stages])
  const [open, setOpen] = useState<'solves' | 'charts'>()
  const close = () => setOpen(undefined)

  if (!ordered.length) {
    return (
      <OneThing label="Stats">
        <h1 className={css({ srOnly: true })}>Stats</h1>
        {above}
        <p className={css({ my: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5', fontSize: 'lg', fontWeight: 'semibold' })}>No solves yet<a href={routeHref({ section: 'solve' })} className={primaryButton}>Go to Solve</a></p>
      </OneThing>
    )
  }
  const [first] = insights
  const trainer = first && trainerById(first.trainer ?? trainerForInsight(first)?.id)
  return (
    <>
      <OneThing label="Stats" foot={(
        <>
          <button type="button" aria-haspopup="dialog" className={footKey} onClick={() => setOpen('solves')}>{!isNormal && `${KINDS.find((entry) => entry.id === kindOf(ordered[0]))!.name}  ·  `}{ordered.length} {ordered.length === 1 ? 'solve' : 'solves'}<Up /></button>
          <button type="button" aria-haspopup="dialog" className={footKey} onClick={() => setOpen('charts')}>Charts<Up /></button>
        </>
      )}>
        <h1 className={css({ srOnly: true })}>Stats</h1>
        <Averages solves={ordered} />
        <Line solves={ordered} />
        <Split ordered={ordered} stagesBySolve={stagesBySolve} />
        {first && (
          <div className={css({ mt: { base: '6', md: '9' }, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4' })}>
            <h2 className={css({ fontSize: { base: '22px', md: '28px' }, lineHeight: '1.15', fontWeight: 'heavy', letterSpacing: '-0.03em', maxW: '22ch', textWrap: 'balance' })}>{plain(first.headline)}</h2>
            {trainer && <a href={routeHref(trainer.id === 'f2l-cube' ? { section: 'train', detail: 'yours' } : { section: 'train', detail: trainer.id, item: trainer.id === 'cases' ? lastLayerSet(first.stage) : undefined })} className={primaryButton}>Train that</a>}
          </div>
        )}
      </OneThing>
      {open === 'solves' && (
        <Sheet label="Solves" onClose={close}>
          {above}
          <Later placeholder={tall}><History ordered={ordered} stagesBySolve={stagesBySolve} onOpenSolve={onOpenSolve} /></Later>
        </Sheet>
      )}
      {open === 'charts' && (
        <Sheet label="Charts" onClose={close}>
          <Later placeholder={tall}>
            <SolveTimes ordered={ordered} stagesBySolve={stagesBySolve} />
            <CfopSplit ordered={ordered} stagesBySolve={stagesBySolve} />
            <StageTrend ordered={ordered} stagesBySolve={stagesBySolve} />
            <TurnSpeed ordered={ordered} />
            {isNormal && <Coaching insights={insights} />}
          </Later>
        </Sheet>
      )}
    </>
  )
}

function History({ ordered, stagesBySolve, onOpenSolve }: { ordered: SolveRecord[]; stagesBySolve: Map<string, StageRecord[]>; onOpenSolve(id: string): void }) {
  const [shown, setShown] = useState(PAGE_SIZE)
  return (
    <>
      <div className={cx(card, css({ overflowX: 'auto' }))}>
        <table className={css({ w: 'full', borderCollapse: 'collapse', fontSize: 'sm' })}>
          <thead>
            <tr className={css({ borderBottomWidth: '1px', borderColor: 'floating' })}>
              <th scope="col" className={css(thRaw, { textAlign: 'left' })}>#</th>
              <th scope="col" className={css(thRaw, { textAlign: 'left' })}>Time</th>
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
                        minH: '48px', px: '2', ml: '-2', textAlign: 'left', lineHeight: '1.25', borderRadius: 'control', cursor: 'pointer', color: 'ink', fontWeight: 'semibold',
                        _focusVisible: { outline: '3px solid', outlineColor: 'ink' }
                      })}
                    >{time}{solve.penalty === '+2' && <span className={css({ ml: '1', fontSize: 'xs', color: 'amber' })}>+2</span>}<span className={css({ display: 'block', fontFamily: 'sans', fontSize: 'xs', fontWeight: 'normal', color: 'inkVariant' })}>{new Date(solve.endedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span></button>
                  </td>
                  {STAGES.map((stage) => <td key={stage.key} className={cx(td, css({ color: 'inkVariant' }))}>{splits[stage.key] === undefined ? DASH : (splits[stage.key]! / 1000).toFixed(1)}</td>)}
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
    </>
  )
}

/** The average of five as large as the time on Solve, the others small beside each other. */
const Averages = memo(function Averages({ solves }: { solves: SolveRecord[] }) {
  const [latest] = solves
  const others = [
    { label: 'single', now: latest.penalty === 'dnf' ? 'DNF' : seconds(effectiveSolveMs(latest)), best: seconds(bestSingle(solves)) },
    ...AVERAGES.filter((count) => count !== 5 && solves.length >= count).map((count) => ({ label: `ao${count}`, now: seconds(averageOf(solves, count)), best: seconds(bestAverageOf(solves, count)) }))
  ]
  const five = averageOf(solves, 5)
  const [whole, fraction] = seconds(five).split('.')
  return (
    <section aria-label="Averages" className={css({ w: 'full', fontVariantNumeric: 'tabular-nums' })}>
      <p className={css({ fontSize: { base: 'min(27vw, 128px)', md: 'clamp(140px, 19vw, 190px)' }, fontWeight: 'heavy', lineHeight: '0.95', letterSpacing: '-0.05em' })}>{whole}{fraction && <span className={css({ opacity: '0.6' })}>.{fraction}</span>}</p>
      <p className={css({ mt: '2', fontSize: 'md', color: 'inkVariant' })}>average of five, best {seconds(bestAverageOf(solves, 5))}</p>
      <ul className={css({ listStyle: 'none', m: '0', mt: '4', p: '0', display: 'flex', justifyContent: 'center', gap: { base: '6', md: '10' } })}>
        {others.map((entry) => <li key={entry.label} className={css({ display: 'flex', flexDirection: 'column', fontSize: 'sm', color: 'inkVariant' })}>{entry.label}<strong className={css({ fontSize: 'xl', lineHeight: '1.2', color: 'ink', fontWeight: 'bold' })}>{entry.now}</strong>best {entry.best}</li>)}
      </ul>
    </section>
  )
})

const Line = memo(function Line({ solves }: { solves: SolveRecord[] }) {
  const times = solves.slice(0, TREND_WINDOW).reverse().flatMap((solve) => (solve.penalty === 'dnf' ? [] : effectiveSolveMs(solve) ?? []))
  if (times.length < 5) return null
  const low = Math.min(...times)
  const span = Math.max(...times) - low || 1
  const path = times.map((time, index) => `${((index / (times.length - 1)) * 100).toFixed(1)},${(38 - ((time - low) / span) * 36).toFixed(1)}`).join(' L')
  return <svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label={`Your last ${times.length} solves, the newest on the right`} className={css({ mt: { base: '6', md: '9' }, w: 'full', h: { base: '16', md: '20' }, overflow: 'visible' })}><path d={`M${path}`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>
})

/** Where the time goes on average, drawn like the split of one solve. */
const Split = memo(function Split({ ordered, stagesBySolve }: { ordered: SolveRecord[]; stagesBySolve: Map<string, StageRecord[]> }) {
  const { rows } = averageSplit(ordered, stagesBySolve)
  const total = sum(rows.map((row) => row.mine))
  if (!total) return null
  return (
    <section aria-label="Average split" className={css({ mt: { base: '6', md: '9' }, w: 'full', maxW: '32rem', display: 'flex', flexDirection: 'column', gap: '2.5' })}>
      <span className={css({ p: '3px', bg: 'body', borderRadius: 'control', display: 'flex', gap: '3px' })}>{rows.map((row) => <span key={row.key} className={css({ h: '5', borderRadius: '6px' })} style={{ width: `${((row.mine ?? 0) / total) * 100}%`, background: row.colour }} />)}</span>
      <span className={css({ display: 'flex', justifyContent: 'space-between', gap: '2', fontVariantNumeric: 'tabular-nums' })}>
        {rows.map((row) => <span key={row.key} className={css({ display: 'inline-flex', alignItems: 'center', gap: '1.5', fontSize: { base: 'sm', md: 'md' }, color: 'inkVariant' })}><StageKey colour={row.colour} />{row.label} <strong className={css({ color: 'ink' })}>{row.mine === undefined ? DASH : (row.mine / 1000).toFixed(1)}</strong></span>)}
      </span>
    </section>
  )
})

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

function averageSplit(ordered: SolveRecord[], stagesBySolve: Map<string, StageRecord[]>) {
  const recent = measuredSolves(ordered, stagesBySolve).slice(0, TREND_WINDOW)
  const splits = recent.map((solve) => ({ total: effectiveSolveMs(solve) ?? 0, splits: solveSplits(solve.id, stagesBySolve.get(solve.id) ?? []) }))
  const fastest = [...splits].sort((left, right) => left.total - right.total).slice(0, Math.max(1, Math.ceil(splits.length / 5)))
  const average = (rows: typeof splits, key: typeof STAGES[number]['key']) => {
    const values = rows.map((row) => row.splits[key]).filter((value): value is number => value !== undefined)
    return values.length ? values.reduce((total, value) => total + value, 0) / values.length : undefined
  }
  return { recent, fastest, rows: STAGES.map((stage) => ({ ...stage, mine: average(splits, stage.key), goal: average(fastest, stage.key) })) }
}

function CfopSplit({ ordered, stagesBySolve }: { ordered: SolveRecord[]; stagesBySolve: Map<string, StageRecord[]> }) {
  const { recent, fastest, rows } = averageSplit(ordered, stagesBySolve)
  if (recent.length < ENOUGH_FOR_A_GOAL) return null
  const total = sum(rows.map((row) => row.mine))
  return (
    <Section id="split" title="Average CFOP split" description={`Your average over the last ${recent.length} smart cube solves. Goal is the same stage in your fastest ${fastest.length} of them.`}>
      <div className={cx(card, css({ p: { base: '4', md: '6' }, display: 'flex', flexDirection: 'column', gap: '5' }))}>
        <div aria-hidden className={css({ display: 'flex', h: '10', p: '5px', gap: '4px', bg: 'body', borderRadius: 'sticker' })}>
          {rows.map((row) => <span key={row.key} className={css({ borderRadius: '8px' })} style={{ flexGrow: row.mine ?? 0, background: row.colour }} />)}
        </div>
        <ul className={css({ display: 'grid', gap: '3', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', listStyle: 'none', m: '0', p: '0' })}>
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
              <strong className={css({ color: 'ink' })}>{worst.label}</strong> has the biggest gap: your fast solves do it {seconds(worst.mine! - worst.goal!)}s quicker than your average.
            </p>
          ) : null
        })()}
      </div>
    </Section>
  )
}

function TurnSpeed({ ordered }: { ordered: SolveRecord[] }) {
  const points: StagePoint[] = ordered.filter((solve) => solve.penalty !== 'dnf' && solve.moveOffsetsMs?.length).slice(0, TREND_WINDOW).reverse().map((solve) => {
    const { totalMs, turns, pace } = paceOf(solve)
    return { solveId: solve.id, values: [totalMs > 0 ? (turns / (totalMs / 1000)) * 1000 : undefined, pace * 1000] }
  })
  if (points.length < 2) return null
  return (
    <Section id="tps" title="Turn speed" description="Turns per second over the whole solve, and between the stops, without every wait of half a second or more. A half turn counts once.">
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
