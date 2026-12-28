import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { css, cx } from 'styled-system/css'
import { useStepAside } from '../../../app/stepAside'
import { CROSS_TURNS, isClean, savedCrosses, sayCross } from '../../../coaching/crossDrill'
import { useTurning } from '../../../device/cubeRemote'
import { useCubeInUse } from '../../../device/restingCube'
import { reportedSides } from '../../../domain/cubeHold'
import { CubeAway, useConnectAction } from '../../shell/CubeStatus'
import { Cube3D } from '../../solve/Cube3D'
import { BluetoothIcon, Icon, IC } from '../../ui/Icon'
import { useSwipe } from '../../ui/useSwipe'
import { useCaseLibrary, useHoldRotation, useKeys, usePuzzle, useRemembered } from '../cases/hooks'
import { CrossShelf } from './CrossShelf'
import { connect as connectKey } from './look'
import { Algorithm, Clock, Line, page, small, step, usePractising } from './parts'
import { useCrosses } from './useCrosses'
import { useLean } from './useLean'
import { useLookAround } from './useLookAround'
import { usePractised } from './usePractised'

export type CrossChoice = { turns?: number; withPair?: boolean }
const FIRST: CrossChoice = {}

/** A mixed cube on the screen that is covered at the first turn. Only a cross that was planned to the end can be done like this. */
export function CrossDrill({ goal }: { goal?: 'cross' | 'pair' } = {}) {
  usePractised('cross')
  usePractising()
  const [choice, remember, ready] = useRemembered<CrossChoice>('trainer-cross', FIRST)
  useEffect(() => { if (ready && goal) remember({ withPair: goal === 'pair' }) }, [ready, goal, remember])
  const withPair = choice.withPair === true
  const library = useCaseLibrary(undefined)
  const puzzle = usePuzzle()
  const rotation = useHoldRotation()
  const { link, connect } = useConnectAction()
  const [isOpen, setIsOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const { pose, lean: held, isLive, upright, atOnce } = useLean(rotation, true)
  const { lean, straighten, tip, handlers } = useLookAround(held, !isLive)
  const place = useCallback(() => { atOnce(); straighten() }, [atOnce, straighten])
  const saved = useMemo(() => savedCrosses(library.attempts), [library.attempts])
  const crosses = useCrosses({ puzzle, rotation, pose, history: ready && library.loaded ? saved : undefined, turns: CROSS_TURNS.find((turns) => turns === choice.turns), withPair, active: !isOpen, onShown: place, onRecord: library.saveAttempt })
  const { remote, phase, isAnswered, start } = crosses
  const results = useMemo(() => [...saved, ...crosses.fresh.filter((result) => !saved.some(({ id }) => id === result.id))], [saved, crosses.fresh])
  const cube = Boolean(link.handle)
  const last = crosses.fresh.at(-1)
  const [closed, setClosed] = useState<string>()
  const isShown = last && last.id !== closed && crosses.startedAt === undefined
  const closing = useSwipe(() => { if (last) setClosed(last.id) })
  useCubeInUse(crosses.startedAt !== undefined)
  useStepAside(useTurning(cube), true)
  useKeys((key) => {
    if (key === 'ArrowRight' || key === 'n') crosses.go('next')
    else if (key === 'ArrowLeft' || key === 'b') crosses.go('again')
    else if (key === 'h') crosses.answer()
    else if (key === 'ArrowUp' || key === 'ArrowDown') tip(0, key === 'ArrowUp' ? -1 : 1)
    else if (key === ',' || key === '.') tip(key === ',' ? -1 : 1, 0)
    else return false
    return true
  }, !isOpen)

  if (library.error && !library.loaded) return <div className={page}><p role="alert" className={css({ p: '8' })}>Local storage could not be opened: {library.error}. Close other tabs of this app and reload.</p></div>

  const ask = () => {
    if (isLive) upright()
    crosses.answer()
  }
  const top = reportedSides(rotation).U
  const style = phase === 'turning' ? 'covered' : phase === 'open' && !isAnswered && !crosses.isCrossIn ? 'cross' : 'full'
  const turned = remote ? isLive ? remote.turned : remote.shown : []
  const hint = phase === 'open' && !isAnswered ? 'Finish it, or any side four times back: again.' : last ? '' : `Plan the whole cross${withPair ? ' and find the first pair' : ''}. Your first turn covers it.${isLive ? '' : ' Drag the cube to see its back.'}`
  const words = [isShown ? sayCross(last, crosses.need ?? last.need) : '', hint].filter(Boolean).join(' ')
  return (
    <div className={page}>
      <h1 className={css({ srOnly: true })}>Cross</h1>
      <div className={css({ w: 'full', maxW: '960px', flex: '1', minH: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', px: { base: '3', md: '8' }, pt: { base: '4', md: '7' }, pb: '1' })}>
        <div className={css({ minH: { base: '72px', md: '88px' }, w: 'full', display: 'grid', placeItems: 'center', textAlign: 'center' })}>
          {isAnswered && remote && <Algorithm steps={remote.steps} done={remote.done} back={remote.turns ? remote.wayBack : []} />}
        </div>
        <div {...handlers} className={css({ flex: '1 1 200px', w: 'full', minH: '130px', containerType: 'size', display: 'grid', placeItems: 'center', touchAction: 'none' })}>
          <button type="button" aria-label="The cross, show the shortest way" aria-pressed={isAnswered} onClick={ask} className={css({ display: 'block', w: 'min(100cqw, 100cqh)', aspectRatio: '1', maxW: '680px', borderRadius: 'card', cursor: 'pointer', _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' } })}>
            {start && <Cube3D setupAlg={[rotation, start.setup, ...turned].filter(Boolean).join(' ')} lean={lean} mask={{ style, top }} />}
          </button>
        </div>
        <div className={css({ flexShrink: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3', textAlign: 'center' })}>
          <div {...closing} className={css({ position: 'relative', px: '12', touchAction: 'pan-y' })}>
            <Clock startedAt={crosses.startedAt} last={isShown ? { success: last.isDone, turnMs: last.ms + (last.pair?.ms ?? 0), isPlain: last.isDone && !isClean(last) } : undefined} />
            {isShown && <button type="button" aria-label="Close the time" onClick={() => setClosed(last.id)} className={cx(step, css({ position: 'absolute', top: '0', right: '0' }))}><Icon d="M6 6l12 12M18 6L6 18" size={16} strokeWidth={2.4} /></button>}
          </div>
          {crosses.error && <p role="alert" className={css({ fontSize: 'sm', color: 'stop' })}>{crosses.error}</p>}
          <p role="status" className={cx(small, css({ minH: '1.4em' }))}>{crosses.startedAt !== undefined ? '' : words}</p>
          {!cube && (
            <div className={css({ display: 'flex', alignItems: 'center', gap: '2' })}>
              <button type="button" aria-label="Again" className={step} onClick={() => crosses.go('again')}><Icon d={IC.back} size={22} strokeWidth={2.4} /></button>
              <button type="button" onClick={() => void connect()} disabled={link.connecting} className={connectKey}><BluetoothIcon size={16} />{link.connecting ? 'Connecting' : 'Connect cube'}</button>
              <button type="button" aria-label="Next" className={step} onClick={() => crosses.go('next')}><Icon d="M9 6l6 6-6 6" size={22} strokeWidth={2.4} /></button>
            </div>
          )}
          {!cube && <p className={small}><CubeAway /></p>}
        </div>
        <Line ref={opener} disabled={!start} onClick={() => setIsOpen(true)}>{start ? `${withPair ? 'Cross and first pair' : 'Cross'}  ·  ${start.need} turns` : 'Loading'}</Line>
      </div>
      {isOpen && <CrossShelf turns={choice.turns} withPair={withPair} results={results.filter((result) => Boolean(result.isWithPair) === withPair)} onGoal={(next) => { remember({ withPair: next }); setIsOpen(false) }} onTurns={(turns) => { remember({ turns }); setIsOpen(false) }} onRemove={(id) => { crosses.forget(id); void library.removeAttempt(id) }} onClose={() => setIsOpen(false)} />}
    </div>
  )
}
