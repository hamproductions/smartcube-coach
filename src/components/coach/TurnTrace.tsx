import { css } from 'styled-system/css'
import type { Trace } from '../../coaching/feedback'
import { stopsIn } from '../../coaching/reading'

export function TurnTrace({ trace }: { trace: Trace }) {
  const total = trace.at.at(-1) ?? 0
  if (total <= 0) return null
  const stops = stopsIn(trace.at)
  const edges = [0, ...stops.map((stop) => stop.after), trace.at.length]
  const runs = edges.slice(1).map((end, index) => ({ from: trace.at[edges[index]], to: trace.at[end - 1] }))
  const place = (ms: number) => (ms / total) * 100
  let pair = 0
  const joins = trace.joins.map((join) => ({ at: trace.at[Math.min(join.index, trace.at.length) - 1], label: join.name === 'cross' ? 'cross' : String(pair += 1) }))
  const gaps = stops.map((stop) => ({ from: trace.at[stop.after - 1], to: trace.at[stop.after] }))
  const label = stops.length ? `${stops.length} ${stops.length === 1 ? 'stop' : 'stops'} in ${trace.at.length} turns` : `${trace.at.length} turns without a stop`
  return (
    <div role="img" aria-label={label} className={css({ position: 'relative', w: 'full', h: '9' })}>
      <span className={css({ position: 'absolute', left: '0', right: '0', top: '7px', h: '1px', bg: 'floating' })} />
      {gaps.map((gap) => (
        <span key={gap.from} className={css({ position: 'absolute', top: '6px', h: '2px', bg: 'amber' })} style={{ left: `${place(gap.from)}%`, width: `${place(gap.to - gap.from)}%` }} />
      ))}
      {runs.map((run) => (
        <span key={run.from} className={css({ position: 'absolute', top: '4px', h: '7px', minW: '7px', borderRadius: 'pill', bg: 'green' })} style={{ left: `${place(run.from)}%`, width: `${place(run.to - run.from)}%` }} />
      ))}
      {joins.map((join) => (
        <span key={`${join.label}-${join.at}`} className={css({ position: 'absolute', top: '0', h: '15px', w: '2px', bg: 'ink' })} style={{ left: `${place(join.at)}%` }}>
          <span className={css({ position: 'absolute', top: '18px', left: '50%', transform: 'translateX(-50%)', fontSize: 'xs', color: 'inkVariant', whiteSpace: 'nowrap' })}>{join.label}</span>
        </span>
      ))}
    </div>
  )
}
