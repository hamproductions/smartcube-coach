import { useEffect, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { ensureSharedCapture, newSharedScramble, subscribeCapture } from '../../device/CubeConnection'
import { DROP_SOLVE_TURNS, useFullTurn } from '../../device/cubeRemote'
import type { CaptureSnapshot } from '../../device/capture'
import { useInspection } from '../../storage/inspection'
import { useInspectionClock } from '../solve/useInspectionClock'
import { useNow } from '../train/cases/hooks'
import { MoveLine } from './MoveLine'
import { command, work } from './stage'

export function useCapture() {
  const [capture, setCapture] = useState<CaptureSnapshot>(() => ensureSharedCapture().snapshot)
  useEffect(() => {
    setCapture(ensureSharedCapture().snapshot)
    return subscribeCapture(setCapture)
  }, [])
  return capture
}

const clock = css({ fontSize: 'clamp(88px, 15vw, 200px)', lineHeight: '0.9', fontWeight: 'heavy', letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums' })

export function LiveSolve() {
  const capture = useCapture()
  const rules = useInspection()
  const inspection = useInspectionClock(capture.status === 'ready' && rules.isOn ? capture.scrambledAtWall : undefined, rules)
  const solving = capture.status === 'solving'
  useNow(solving)
  useFullTurn(solving, () => { void newSharedScramble().catch(() => undefined) }, '', DROP_SOLVE_TURNS)
  const moves = capture.scramble.split(/\s+/).filter(Boolean)
  const elapsed = solving && capture.startedAtWall !== undefined ? (Date.now() - capture.startedAtWall) / 1000 : 0
  return (
    <div className={work}>
      {capture.status === 'scrambling' && (
        <>
          <p className={css({ fontSize: { base: 'md', md: 'lg' }, fontWeight: 'medium' })}>Scramble with white on top and green in front</p>
          <MoveLine label="Scramble" moves={moves} done={Math.min(capture.matchedIndex ?? 0, moves.length)} offTrack={capture.offTrack} back={capture.recovery ?? []} />
        </>
      )}
      {capture.status === 'ready' && <p className={command}>Inspect. Then solve.</p>}
      {inspection && <p aria-label="Inspection" className={cx(clock, css({ color: inspection.mood === 'late' ? 'stop' : inspection.mood === 'soon' ? 'cube.d' : 'inherit' }))}>{inspection.text}</p>}
      {solving && <p aria-label="Timer" className={clock}>{elapsed.toFixed(1)}</p>}
      {(capture.status === 'complete' || capture.status === 'idle') && <p role="status" className={css({ fontSize: 'lg', fontWeight: 'medium' })}>Next one.</p>}
    </div>
  )
}
