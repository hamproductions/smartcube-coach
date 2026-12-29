import { useEffect, useMemo, useRef, useState } from 'react'
import { CROSS_TURNS, isClean, savedCrosses, sayCross } from '../../../coaching/crossDrill'
import { reportedSides } from '../../../domain/cubeHold'
import { useCaseLibrary, usePuzzle, useRemembered } from '../cases/hooks'
import { CrossShelf } from './CrossShelf'
import { DrillStage } from './DrillStage'
import { Algorithm, NoStorage } from './parts'
import { useCrosses } from './useCrosses'
import { useDrillKeys, useDrillScreen } from './useDrillScreen'
import { usePractised } from './usePractised'

export type CrossChoice = { turns?: number; withPair?: boolean }
const FIRST: CrossChoice = {}

/** A mixed cube on the screen that is covered at the first turn. Only a cross that was planned to the end can be done like this. */
export function CrossDrill({ goal }: { goal?: 'cross' | 'pair' } = {}) {
  usePractised('cross')
  const [choice, remember, ready] = useRemembered<CrossChoice>('trainer-cross', FIRST)
  useEffect(() => { if (ready && goal) remember({ withPair: goal === 'pair' }) }, [ready, goal, remember])
  const withPair = choice.withPair === true
  const library = useCaseLibrary(undefined)
  const puzzle = usePuzzle()
  const opener = useRef<HTMLButtonElement>(null)
  const { rotation, isOpen, setIsOpen, pose, lean, isLive, upright, place, tip, drag } = useDrillScreen()
  const saved = useMemo(() => savedCrosses(library.attempts), [library.attempts])
  const crosses = useCrosses({ puzzle, rotation, pose, history: ready && library.loaded ? saved : undefined, turns: CROSS_TURNS.find((turns) => turns === choice.turns), withPair, active: !isOpen, onShown: place, onRecord: library.saveAttempt, onTakeBack: library.removeAttempt })
  const { remote, phase, isAnswered, start } = crosses
  const results = useMemo(() => [...saved, ...crosses.fresh.filter((result) => !saved.some(({ id }) => id === result.id))], [saved, crosses.fresh])
  const { last } = crosses
  const [closed, setClosed] = useState<string>()
  const isShown = last && last.id !== closed && crosses.startedAt === undefined
  const ask = () => {
    if (isLive) upright()
    crosses.answer()
  }
  useDrillKeys(!isOpen, crosses.startedAt !== undefined, tip, crosses.go, ask)
  if (library.error && !library.loaded) return <NoStorage reason={library.error} />

  const style = phase === 'turning' ? 'covered' : phase === 'open' && !isAnswered && !crosses.isCrossIn ? 'cross' : 'full'
  const turned = remote ? isLive ? remote.turned : remote.shown : []
  const hint = phase === 'open' && !isAnswered ? 'Finish it, or turn any side anticlockwise four times to start again.' : last ? '' : `Plan the whole cross${withPair ? ' and find the first pair' : ''}. Your first turn hides it.${isLive ? '' : ' Drag the cube to see its back.'}`
  return (
    <DrillStage
      title="Cross" cubeLabel="Cross. Show the shortest solution" isPressed={isAnswered} onCube={ask} drag={drag}
      above={isAnswered && remote && <Algorithm steps={remote.steps} done={remote.done} back={remote.turns ? remote.wayBack : []} />}
      cube={start && { setupAlg: [rotation, start.setup, ...turned].filter(Boolean).join(' '), lean, mask: { style, top: reportedSides(rotation).U } }}
      startedAt={crosses.startedAt} last={isShown ? { success: last.isDone, turnMs: last.ms + (last.pair?.ms ?? 0), isPlain: last.isDone && !isClean(last) } : undefined} onCloseTime={() => { if (last) setClosed(last.id) }}
      error={crosses.error} words={[isShown ? sayCross(last, crosses.need ?? last.need) : '', hint].filter(Boolean).join(' ')} onGo={crosses.go}
      line={start ? `${withPair ? 'Cross and first pair' : 'Cross'}  ·  ${start.need} turns` : ''} opener={opener} onOpen={() => setIsOpen(true)}
    >
      {isOpen && <CrossShelf turns={choice.turns} withPair={withPair} results={results.filter((result) => Boolean(result.isWithPair) === withPair)} onGoal={(next) => { remember({ withPair: next }); setIsOpen(false) }} onTurns={(turns) => { remember({ turns }); setIsOpen(false) }} onRemove={(id) => { crosses.forget(id); void library.removeAttempt(id) }} onClose={() => setIsOpen(false)} />}
    </DrillStage>
  )
}
