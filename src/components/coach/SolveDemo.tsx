import { useEffect, useMemo, useRef, useState } from 'react'
import { css } from 'styled-system/css'
import type { Demo } from '../../coaching/demo'
import { Cube3D } from '../solve/Cube3D'
import { bandSecondary } from '../ui/Page'
import { TurnTrace } from './TurnTrace'

const LEAD_MS = 700

const still = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Plays the cut of a real solve once, at the speed it was turned, then rests on the stop. */
export function SolveDemo({ demo, rotation }: { demo: Demo; rotation: string }) {
  const stop = demo.trace.at[demo.stopAfter - 1]
  const end = demo.trace.at.at(-1) ?? 0
  const [playing, setPlaying] = useState(() => !still())
  const [at, setAt] = useState(playing ? -LEAD_MS : stop)
  const place = useRef(at)
  useEffect(() => {
    if (!playing) return
    let frame = 0
    let last = performance.now()
    const tick = () => {
      const now = performance.now()
      if (!document.hidden) place.current += now - last
      last = now
      if (place.current >= end + LEAD_MS) { place.current = stop; setAt(stop); setPlaying(false); return }
      setAt(place.current)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, end, stop])
  const press = () => {
    if (!playing && place.current === stop) place.current = -LEAD_MS
    setPlaying((value) => !value)
  }

  const turned = demo.trace.at.filter((stamp) => stamp <= at).length
  const stopped = at >= stop && at < demo.trace.at[demo.stopAfter]
  const alg = useMemo(() => [demo.solve.scramble, ...demo.solve.moves.slice(0, demo.from + turned)].join(' '), [demo, turned])
  const day = new Date(demo.solve.endedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
  return (
    <figure aria-label={`Your solve from ${day}. ${demo.caption}`} className={css({ m: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4', w: 'full', maxW: '30rem', color: 'onFace' })}>
      <div className={css({ w: { base: '220px', md: 'min(38vh, 360px)' }, aspectRatio: '1' })}><Cube3D setupAlg={alg} viewRotation={rotation} /></div>
      <div className={css({ w: 'full', '& [data-join]': { color: 'onFace' } })}><TurnTrace trace={demo.trace} playhead={Math.max(0, Math.min(end, at))} /></div>
      <figcaption className={css({ fontSize: { base: 'md', md: 'lg' }, fontWeight: 'semibold', textAlign: 'center', minH: '1.5em' })}>{stopped ? demo.caption : `Your solve, ${day}`}</figcaption>
      <button type="button" onClick={press} className={bandSecondary}>{playing ? 'Pause' : 'Play your solve'}</button>
    </figure>
  )
}
