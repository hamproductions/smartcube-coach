import { css } from 'styled-system/css'
import type { Trace } from '../../coaching/feedback'
import { stopsIn } from '../../coaching/reading'

/** Pixels from the middle of a name to the middle of the next, so that they stand beside each other. */
const roomAfter = (label: string) => (label === 'cross' ? 22 : 12)

export function TurnTrace({ trace, playhead }: { trace: Trace; playhead?: number }) {
  const total = trace.at.at(-1) ?? 0
  if (total <= 0) return null
  const stops = stopsIn(trace.at)
  const edges = [0, ...stops.map((stop) => stop.after), trace.at.length]
  const runs = edges.slice(1).map((end, index) => ({ from: trace.at[edges[index]], to: trace.at[end - 1] }))
  const place = (ms: number) => (ms / total) * 100
  let pair = 0
  const joins = trace.joins.map((join) => ({ at: trace.at[Math.min(join.index, trace.at.length) - 1], label: join.name === 'cross' ? 'cross' : String(pair = join.pair ?? pair + 1) }))
  const labels = joins.reduce<Array<{ label: string; left: string }>>((placed, { label, at }, index) => {
    const before = placed.at(-1)
    const own = before ? `max(${place(at)}%, ${before.left} + ${roomAfter(before.label)}px)` : `${place(at)}%`
    const needed = joins.slice(index, -1).reduce((sum, join) => sum + roomAfter(join.label), 0)
    return [...placed, { label, left: `min(${own}, 100% - ${needed}px)` }]
  }, [])
  const gaps = stops.map((stop) => ({ from: trace.at[stop.after - 1], to: trace.at[stop.after] }))
  const label = stops.length ? `${stops.length} ${stops.length === 1 ? 'stop' : 'stops'} in ${trace.at.length} turns` : `${trace.at.length} turns without a stop`
  return (
    <div role="img" aria-label={label} className={css({ w: 'full', pb: joins.length ? '6' : '0' })}>
      <div className={css({ bg: 'body', borderRadius: '9px', p: '4px' })}>
        <div className={css({ position: 'relative', h: '18px' })}>
          {gaps.map((gap) => (
            <span key={gap.from} className={css({ position: 'absolute', top: '7px', h: '4px', bg: 'stop' })} style={{ left: `${place(gap.from)}%`, width: `${place(gap.to - gap.from)}%` }} />
          ))}
          {runs.map((run) => (
            <span key={run.from} className={css({ position: 'absolute', top: '0', h: '18px', minW: '8px', borderRadius: '5px', bg: 'onBody' })} style={{ left: `min(${place(run.from)}%, calc(100% - 8px))`, width: `${place(run.to - run.from)}%` }} />
          ))}
          {joins.map((join) => (
            <span key={`${join.label}-${join.at}`} className={css({ position: 'absolute', top: '-2px', h: '22px', w: '3px', ml: '-1.5px', bg: 'body' })} style={{ left: `${place(join.at)}%` }} />
          ))}
          {labels.map((entry) => (
            <span key={entry.label} data-join="" className={css({ position: 'absolute', top: '26px', transform: 'translateX(-50%)', fontSize: 'xs', fontWeight: 'medium', lineHeight: '1', color: 'ink', whiteSpace: 'nowrap' })} style={{ left: entry.left }}>{entry.label}</span>
          ))}
          {playhead !== undefined && <span className={css({ position: 'absolute', top: '-8px', h: '34px', w: '4px', ml: '-2px', borderRadius: '2px', bg: 'stop', boxShadow: '0 0 0 2px {colors.body}' })} style={{ left: `${Math.min(100, place(playhead))}%` }} />}
        </div>
      </div>
    </div>
  )
}
