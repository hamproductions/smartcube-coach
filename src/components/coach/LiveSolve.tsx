import { useEffect, useState } from 'react'
import { css } from 'styled-system/css'
import { ensureSharedCapture, subscribeCapture } from '../../device/CubeConnection'
import type { CaptureSnapshot } from '../../device/capture'
import { useNow } from '../train/cases/hooks'
import { MoveLine } from './MoveLine'

export function LiveSolve() {
  const [capture, setCapture] = useState<CaptureSnapshot>(() => ensureSharedCapture().snapshot)
  useEffect(() => {
    setCapture(ensureSharedCapture().snapshot)
    return subscribeCapture(setCapture)
  }, [])
  const solving = capture.status === 'solving'
  useNow(solving)
  const moves = capture.scramble.split(/\s+/).filter(Boolean)
  const elapsed = solving && capture.startedAtWall !== undefined ? (Date.now() - capture.startedAtWall) / 1000 : 0
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5', w: 'full', maxW: '46rem', minH: { base: '11rem', lg: '17rem' }, justifyContent: 'center' })}>
      {capture.status === 'scrambling' && (
        <>
          <p className={css({ fontSize: 'sm', color: 'inkVariant' })}>Scramble with white on top and green in front</p>
          <MoveLine label="Scramble" moves={moves} done={Math.min(capture.matchedIndex ?? 0, moves.length)} offTrack={capture.offTrack} back={capture.recovery ?? []} />
        </>
      )}
      {capture.status === 'ready' && <p className={css({ fontSize: { base: '28px', md: '44px' }, lineHeight: '1.1', fontWeight: 'semibold', letterSpacing: '-0.025em', textAlign: 'center' })}>Inspect. Then solve.</p>}
      {solving && <p aria-label="Timer" className={css({ fontFamily: 'mono', fontSize: { base: '76px', md: '120px' }, lineHeight: '1', fontWeight: 'bold', letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums' })}>{elapsed.toFixed(1)}</p>}
      {(capture.status === 'complete' || capture.status === 'idle') && <p role="status" className={css({ color: 'inkVariant' })}>Next one.</p>}
    </div>
  )
}
