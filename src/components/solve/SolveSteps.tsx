import { useState } from 'react'
import { css, cx } from 'styled-system/css'
import { token } from 'styled-system/tokens'
import { caseTitle, hasOwnName } from '../../domain/caseTitle'
import type { AlgorithmRecord, SolveRecord, StageRecord } from '../../domain/models'
import { turnMetrics } from '../../domain/turnMetrics'
import { CasePicture } from '../ui/CaseTag'
import { DASH, card, mono, sectionTitle } from '../ui/Page'
import { Swatch, secs, slotLabel, smallLabel, stageMs } from './stageParts'

const CHART_TABS = ['Time per step', 'TPS per step', 'Totals'] as const
const RECOGNITION_COLOUR = token.var('colors.look')
const EXECUTION_COLOUR = token.var('colors.turn')

function niceMax(value: number) {
  if (value <= 0) return 1
  const step = value <= 5 ? 1 : value <= 12 ? 2 : 5
  return Math.ceil(value / step) * step
}

export function StepCharts({ stages, solve, penalty, activeId, tokensFor }: { stages: StageRecord[]; solve: SolveRecord; penalty: 'none' | 'plus_two' | 'dnf'; activeId?: string; tokensFor: (stage: StageRecord) => string[] }) {
  const [tab, setTab] = useState<typeof CHART_TABS[number]>('Time per step')
  const W = 640
  const H = 260
  const left = 40
  const bottom = 40
  const top = 28
  const plotW = W - left - 12
  const plotH = H - top - bottom
  const band = plotW / stages.length
  const bars = stages.map((stage) => ({ stage, look: (stage.recognitionMs ?? 0) / 1000, turn: (stage.executionMs ?? 0) / 1000 }))
  const timeMax = niceMax(Math.max(...bars.map((bar) => bar.look + bar.turn)))
  const tps = stages.map((stage) => {
    const htm = turnMetrics(tokensFor(stage)).htm
    const ms = stage.executionMs ?? stageMs(stage)
    return ms && htm ? htm / (ms / 1000) : undefined
  })
  const measured = tps.flatMap((value, position) => value === undefined ? [] : [{ value, position }])
  const tpsMax = niceMax(Math.max(0, ...measured.map((point) => point.value)))
  const max = tab === 'TPS per step' ? tpsMax : timeMax
  const ticks = Array.from({ length: 6 }, (_, position) => (max / 5) * position)
  const y = (value: number) => top + plotH - (value / max) * plotH
  const centre = (position: number) => left + band * position + band / 2
  const recognition = bars.reduce((sum, bar) => sum + bar.look, 0)
  const execution = bars.reduce((sum, bar) => sum + bar.turn, 0)
  const totals = [
    { label: 'Inspection', value: solve.inspectionMs === undefined ? DASH : `${secs(solve.inspectionMs)}s` },
    { label: 'Total recognition', value: `${recognition.toFixed(2)}s` },
    { label: 'Total execution', value: `${execution.toFixed(2)}s` },
    { label: 'Solving time', value: `${secs(solve.endedAt - solve.startedAt)}s` },
    { label: 'Penalty', value: penalty === 'plus_two' ? '+2' : penalty === 'dnf' ? 'DNF' : 'None' },
    { label: 'Steps', value: String(stages.length) }
  ]
  return (
    <section aria-label="Step charts" className={cx(card, css({ p: { base: '4', md: '6' }, display: 'flex', flexDirection: 'column', gap: '4' }))}>
      <div role="tablist" aria-label="Chart" className={css({ alignSelf: 'flex-start', maxW: 'full', display: 'flex', gap: '3px', p: '4px', bg: 'body', borderRadius: 'sticker', overflowX: 'auto' })}>
        {CHART_TABS.map((name) => (
          <button key={name} type="button" role="tab" aria-selected={tab === name} onClick={() => setTab(name)}
            className={css({ minH: '44px', px: '4', fontSize: 'sm', fontWeight: 'semibold', whiteSpace: 'nowrap', borderRadius: '9px', bg: 'key', color: 'onBodyDim', cursor: 'pointer', _hover: { color: 'onBody' }, '&[aria-selected=true]': { bg: 'face', color: 'onFace' }, _focusVisible: { outline: '3px solid', outlineColor: 'currentColor', outlineOffset: '-3px' } })}
          >{name}</button>
        ))}
      </div>
      {tab === 'Totals' ? (
        <div className={css({ display: 'grid', gap: '3', gridTemplateColumns: { base: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' } })}>
          {totals.map((item) => (
            <div key={item.label} className={css({ bg: 'surface', borderRadius: 'control', p: '4', display: 'flex', flexDirection: 'column', gap: '1', alignItems: 'center', textAlign: 'center' })}>
              <span className={cx(mono, css({ fontSize: '2xl', fontWeight: 'semibold' }))}>{item.value}</span>
              <span className={smallLabel}>{item.label}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className={css({ overflowX: 'auto' })}>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tab === 'TPS per step' ? `Turns per second by step: ${stages.map((stage, position) => `${slotLabel(stage)} ${tps[position]?.toFixed(1) ?? 'not measured'}`).join(', ')}` : `Recognition and execution seconds by step: ${bars.map((bar) => `${slotLabel(bar.stage)} ${bar.look.toFixed(2)} looking, ${bar.turn.toFixed(2)} turning`).join(', ')}`} className={css({ w: 'full', minW: '28rem', h: 'auto', display: 'block' })}>
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={left} x2={W - 12} y1={y(tick)} y2={y(tick)} className={css({ stroke: 'floating' })} strokeWidth={1} />
                <text x={left - 8} y={y(tick) + 4} textAnchor="end" fontSize={12} className={css({ fill: 'inkVariant' })}>{tick % 1 === 0 ? tick : tick.toFixed(1)}</text>
              </g>
            ))}
            {stages.map((stage, position) => stage.id === activeId && <rect key={`active-${stage.id}`} x={left + band * position} y={top} width={band} height={plotH} className={css({ fill: 'surface' })} />)}
            {tab === 'Time per step' ? bars.map((bar, position) => {
              const width = Math.min(48, band * 0.7)
              const x = centre(position) - width / 2
              return (
                <g key={bar.stage.id}>
                  <rect x={x} y={y(bar.look)} width={width} height={top + plotH - y(bar.look)} style={{ fill: RECOGNITION_COLOUR }} rx={3} />
                  <rect x={x} y={y(bar.look + bar.turn)} width={width} height={y(bar.look) - y(bar.look + bar.turn)} style={{ fill: EXECUTION_COLOUR }} rx={3} />
                </g>
              )
            }) : (
              <>
                <polyline points={measured.map(({ value, position }) => `${centre(position)},${y(value)}`).join(' ')} fill="none" className={css({ stroke: 'ink' })} strokeWidth={3} strokeLinejoin="round" />
                {measured.map(({ value, position }) => (
                  <g key={stages[position].id}>
                    <circle cx={centre(position)} cy={y(value)} r={5} className={css({ fill: 'ink' })} />
                    <text x={centre(position)} y={y(value) - 10} textAnchor="middle" fontSize={12} fontWeight={600} className={css({ fill: 'ink' })}>{value.toFixed(1)}</text>
                  </g>
                ))}
              </>
            )}
            {stages.map((stage, position) => (
              <text key={`label-${stage.id}`} x={centre(position)} y={H - bottom + 18} textAnchor="middle" fontSize={12} fontWeight={stage.id === activeId ? 700 : 400} className={css({ fill: 'ink' })}>{slotLabel(stage)}</text>
            ))}
          </svg>
          {tab === 'Time per step' && (
            <p className={css({ display: 'flex', gap: '4', fontSize: 'xs', color: 'inkVariant', mt: '2' })}>
              <span className={css({ display: 'inline-flex', alignItems: 'center', gap: '1.5' })}><span aria-hidden className={css({ w: '3', h: '3', borderRadius: '2px' })} style={{ background: RECOGNITION_COLOUR }} />Recognition</span>
              <span className={css({ display: 'inline-flex', alignItems: 'center', gap: '1.5' })}><span aria-hidden className={css({ w: '3', h: '3', borderRadius: '2px' })} style={{ background: EXECUTION_COLOUR }} />Execution</span>
            </p>
          )}
        </div>
      )}
    </section>
  )
}

export function StepTable({ records, stages, spans, activeId, tokensFor }: { records: Map<string, AlgorithmRecord>; stages: StageRecord[]; spans: Array<{ stage: StageRecord; colour: string }>; activeId?: string; tokensFor: (stage: StageRecord) => string[] }) {
  const columns = stages.map((stage) => {
    const metrics = turnMetrics(tokensFor(stage))
    const ms = stageMs(stage)
    return { stage, metrics, ms, colour: spans.find((entry) => entry.stage.id === stage.id)?.colour }
  })
  let running = 0
  const cumulative = columns.map((column) => (running += column.ms ?? 0))
  const totalMs = running
  const sum = (pick: (column: typeof columns[number]) => number | undefined) => columns.reduce((total, column) => total + (pick(column) ?? 0), 0)
  const recognition = sum((column) => column.stage.recognitionMs)
  const execution = sum((column) => column.stage.executionMs)
  const totals = turnMetrics(columns.flatMap((column) => tokensFor(column.stage)))
  const pct = (part: number) => totalMs > 0 ? ` (${Math.round((part / totalMs) * 100)}%)` : ''
  const rows: Array<{ label: string; cells: string[]; total: string }> = [
    { label: 'Recognition', cells: columns.map((column) => column.stage.recognitionMs ? secs(column.stage.recognitionMs) : DASH), total: `${secs(recognition)}${pct(recognition)}` },
    { label: 'Execution', cells: columns.map((column) => secs(column.stage.executionMs)), total: `${secs(execution)}${pct(execution)}` },
    { label: 'Step time', cells: columns.map((column) => secs(column.ms)), total: secs(totalMs) },
    { label: 'Total time', cells: cumulative.map((value) => secs(value)), total: secs(totalMs) },
    { label: 'HTM', cells: columns.map((column) => String(column.metrics.htm)), total: String(totals.htm) },
    { label: 'QTM', cells: columns.map((column) => String(column.metrics.qtm)), total: String(totals.qtm) },
    { label: 'STM', cells: columns.map((column) => String(column.metrics.stm)), total: String(totals.stm) },
    { label: 'ETM', cells: columns.map((column) => String(column.metrics.etm)), total: String(totals.etm) },
    { label: 'TPS', cells: columns.map((column) => {
      const turning = column.stage.executionMs ?? column.ms
      return turning && column.metrics.htm ? (column.metrics.htm / (turning / 1000)).toFixed(2) : DASH
    }), total: totalMs > 0 ? (totals.htm / (totalMs / 1000)).toFixed(2) : DASH }
  ]
  return (
    <section aria-labelledby="step-heading" className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}>
      <h2 id="step-heading" className={sectionTitle}>Step analysis</h2>
      <div className={cx(card, css({ overflowX: 'auto' }))}>
        <table className={cx(mono, css({ w: 'full', borderCollapse: 'collapse', fontSize: 'sm', fontVariantNumeric: 'tabular-nums' }))}>
          <thead>
            <tr>
              <th className={css({ p: '3' })} />
              {columns.map((column) => (
                <th key={column.stage.id} scope="col" className={css({ p: '3', fontWeight: 'normal', textAlign: 'center', whiteSpace: 'nowrap', '&[data-active]': { bg: 'surface' } })} data-active={column.stage.id === activeId || undefined}>
                  <span className={css({ display: 'inline-flex', alignItems: 'center', gap: '1.5', fontFamily: 'sans', fontWeight: 'semibold', fontSize: 'sm' })}>
                    {column.stage.slotColours ? <Swatch colours={column.stage.slotColours} /> : <span aria-hidden className={css({ w: '3', h: '3', borderRadius: '4px', borderWidth: '2px', borderColor: 'body' })} style={{ background: column.colour }} />}
                    {slotLabel(column.stage)}
                  </span>
                  {column.stage.caseName && <span className={css({ display: 'grid', justifyItems: 'center', gap: '1', mt: '2', fontSize: '2xs', color: 'inkVariant' })}>{records.has(column.stage.caseId ?? '') && <CasePicture record={records.get(column.stage.caseId!)} size={56} silent={hasOwnName(column.stage.caseName)} />}{hasOwnName(column.stage.caseName) && caseTitle(column.stage.caseName)}</span>}
                </th>
              ))}
              <th scope="col" className={css({ p: '3', fontFamily: 'sans', fontWeight: 'semibold', fontSize: 'sm', textAlign: 'center' })}>Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className={css({ borderTopWidth: '1px', borderColor: 'floating' })}>
                <th scope="row" className={css({ p: '3', textAlign: 'left', fontFamily: 'sans', fontWeight: 'medium', fontSize: 'sm', color: 'inkVariant', whiteSpace: 'nowrap' })}>{row.label}</th>
                {row.cells.map((cell, position) => (
                  <td key={position} className={css({ p: '3', textAlign: 'center', '&[data-active]': { bg: 'surface' } })} data-active={columns[position].stage.id === activeId || undefined}>{cell}</td>
                ))}
                <td className={css({ p: '3', textAlign: 'center', whiteSpace: 'nowrap' })}>{row.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
