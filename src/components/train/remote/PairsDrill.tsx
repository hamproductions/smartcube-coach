import { useMemo, useRef, useState } from 'react'
import { isEasyFirst, passedBy, savedPairs, sayPairs } from '../../../coaching/pairsDrill'
import { reportedSides, type Side } from '../../../domain/cubeHold'
import { useCaseLibrary, usePuzzle } from '../cases/hooks'
import { DrillStage } from './DrillStage'
import { PairsShelf } from './PairsShelf'
import { NoStorage } from './parts'
import { useDrillKeys, useDrillScreen } from './useDrillScreen'
import { usePairs } from './usePairs'
import { usePractised } from './usePractised'

/** Four pairs on a finished cross, in sight all the time. What counts is which one is taken first, and the standing before each. */
export function PairsDrill() {
  usePractised('pairs')
  const library = useCaseLibrary(undefined)
  const puzzle = usePuzzle()
  const opener = useRef<HTMLButtonElement>(null)
  const { rotation, isOpen, setIsOpen, pose, lean, isLive, place, tip, drag } = useDrillScreen()
  const pairs = usePairs({ puzzle, rotation, pose, active: !isOpen, onShown: place, onRecord: library.saveAttempt })
  const { remote, start, passed } = pairs
  const saved = useMemo(() => savedPairs(library.attempts), [library.attempts])
  const results = useMemo(() => [...saved, ...pairs.fresh.filter((result) => !saved.some(({ id }) => id === result.id))], [saved, pairs.fresh])
  const last = pairs.fresh.at(-1)
  const [closed, setClosed] = useState<string>()
  const isShown = last && last.id !== closed && pairs.startedAt === undefined
  useDrillKeys(!isOpen, pairs.startedAt !== undefined, tip, pairs.go, pairs.look)
  if (library.error && !library.loaded) return <NoStorage reason={library.error} />

  const sides = reportedSides(rotation)
  const turned = remote ? isLive ? remote.turned : remote.shown : []
  const alg = passed ? [rotation, passed.setup] : start && [rotation, start.setup, ...turned]
  const words = passed ? 'Here this pair was open, with both pieces on top.' : isShown ? sayPairs(last) : last ? '' : `Solve the four pairs. Take the ones with both pieces on top first.${isLive ? '' : ' Drag the cube to see its back.'}`
  return (
    <DrillStage
      title="Pairs" cubeLabel={passedBy(last ?? { pairs: [], isDone: false, lookMs: 0, ms: 0 }) ? 'The cube, show the easy pair that was open' : 'The cube'} isPressed={passed !== undefined} onCube={pairs.look} drag={drag}
      cube={alg && { setupAlg: alg.filter(Boolean).join(' '), lean, highlight: passed?.pieces.map((piece) => piece.replace(/[URFDLB]/g, (side) => sides[side as Side])) }}
      startedAt={pairs.startedAt} last={isShown ? { success: last.isDone, turnMs: last.ms, isPlain: last.isDone && !isEasyFirst(last) } : undefined} onCloseTime={() => { if (last) setClosed(last.id) }}
      error={pairs.error} words={words} onGo={pairs.go} line="Pairs  ·  easy ones first" opener={opener} onOpen={() => setIsOpen(true)}
    >
      {isOpen && <PairsShelf results={results} onRemove={(id) => { pairs.forget(id); void library.removeAttempt(id) }} onClose={() => setIsOpen(false)} />}
    </DrillStage>
  )
}
