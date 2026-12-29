import { useEffect, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { cancelSolve, ensureSharedCapture, subscribeCapture, useCubeConnection } from '../../device/CubeConnection'
import { DROP_SOLVE_TURNS, useFullTurn } from '../../device/cubeRemote'
import type { CaptureSnapshot } from '../../device/capture'
import { useInspection } from '../../storage/inspection'
import { CancelKey } from '../solve/CancelKey'
import { LiveCube, liveAlg } from '../solve/LiveCube'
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
  const isUnderWay = solving || capture.status === 'ready'
  const cancel = () => { void cancelSolve().catch(() => undefined) }
  useFullTurn(isUnderWay, cancel, '', DROP_SOLVE_TURNS)
  const connected = useCubeConnection().handle !== undefined
  const moves = capture.scramble.split(/\s+/).filter(Boolean)
  const elapsed = solving && capture.startedAtWall !== undefined ? (Date.now() - capture.startedAtWall) / 1000 : 0
  return (
    <>
    <div className={cx(work, css({ h: { base: '15.5rem', lg: '19rem' }, minH: '0', flexShrink: '0' }))}>
      {capture.status === 'scrambling' && (
        <>
          <p className={css({ fontSize: { base: 'md', md: 'lg' }, fontWeight: 'medium', textAlign: 'center' })}>{capture.isAfterCancel ? 'Scramble from here, or solve it first.' : 'Scramble with white on top and green in front'}</p>
          <MoveLine label="Scramble" moves={moves} done={Math.min(capture.matchedIndex ?? 0, moves.length)} offTrack={capture.offTrack && !capture.isAfterCancel} back={capture.recovery ?? []} />
        </>
      )}
      {capture.status === 'ready' && <p className={command}>Inspect. Then solve.</p>}
      {inspection && <p aria-label="Inspection" className={cx(clock, css({ color: inspection.mood === 'late' ? 'stop' : inspection.mood === 'soon' ? 'cube.d' : 'inherit' }))}>{inspection.text}</p>}
      {solving && <p aria-label="Timer" className={clock}>{elapsed.toFixed(1)}</p>}
      {['complete', 'cancelled', 'idle'].includes(capture.status) && <p role="status" className={css({ fontSize: 'lg', fontWeight: 'medium' })}>Next one.</p>}
      {isUnderWay && <CancelKey onCancel={cancel} />}
    </div>
    <div className={css({ w: { base: 'min(76vw, 32dvh)', lg: 'min(42dvh, 480px)' }, aspectRatio: '1', flexShrink: '0' })}><LiveCube alg={liveAlg(capture, connected)} scrambledAt={capture.scrambledAt} /></div>
    </>
  )
}
