import { useEffect, useMemo, useState } from 'react'
import { css } from 'styled-system/css'
import type { Demo } from '../../coaching/demo'
import { Cube3D } from '../solve/Cube3D'
import { TurnTrace } from './TurnTrace'

const HOLD_START = 700
const HOLD_END = 1600

const still = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Plays the cut of a real solve at the speed it was turned, over and over. */
export function SolveDemo({ demo, rotation }: { demo: Demo; rotation: string }) {
  const [at, setAt] = useState(() => (still() ? demo.trace.at[demo.stopAfter - 1] : -HOLD_START))
  const end = demo.trace.at.at(-1) ?? 0
  useEffect(() => {
    if (still()) return
    let frame = 0
    const from = performance.now()
    const tick = () => {
      frame = requestAnimationFrame(tick)
      if (document.hidden) return
      setAt(((performance.now() - from) % (HOLD_START + end + HOLD_END)) - HOLD_START)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [end])

  const turned = demo.trace.at.filter((stamp) => stamp <= at).length
  const stopped = at >= demo.trace.at[demo.stopAfter - 1] + 250 && at < demo.trace.at[demo.stopAfter]
  const alg = useMemo(() => [demo.solve.scramble, ...demo.solve.moves.slice(0, demo.from + turned)].join(' '), [demo, turned])
  const day = new Date(demo.solve.endedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
  return (
    <figure aria-label={`Your solve from ${day}. ${demo.caption}`} className={css({ m: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4', w: 'full', maxW: '30rem', color: 'onFace' })}>
      <div className={css({ w: { base: '220px', md: 'min(38vh, 360px)' }, aspectRatio: '1' })}><Cube3D setupAlg={alg} viewRotation={rotation} /></div>
      <div className={css({ w: 'full', '& [data-join]': { color: 'onFace' } })}><TurnTrace trace={demo.trace} playhead={Math.max(0, Math.min(end, at))} /></div>
      <figcaption className={css({ fontSize: { base: 'md', md: 'lg' }, fontWeight: 'semibold', textAlign: 'center', minH: '2.6em' })}>
        {stopped || still() ? demo.caption : `Your solve, ${day}`}
      </figcaption>
    </figure>
  )
}
