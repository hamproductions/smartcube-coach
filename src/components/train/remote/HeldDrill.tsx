import { useEffect, useMemo, useRef, useState } from 'react'
import { css } from 'styled-system/css'
import { FIVE, isHeld, savedHeld, sayHeld } from '../../../coaching/heldDrill'
import { reportedSides } from '../../../domain/cubeHold'
import { useCubeOn } from '../../../device/cubeRemote'
import { Marks } from '../../ui/Marks'
import { useCaseLibrary, usePuzzle } from '../cases/hooks'
import { DrillStage } from './DrillStage'
import { HeldShelf } from './HeldShelf'
import { Algorithm, NoStorage } from './parts'
import { useDrillKeys, useDrillScreen } from './useDrillScreen'
import { useHeld } from './useHeld'
import { useHeldCases } from './useHeldCases'
import { usePractised } from './usePractised'

/** A gyroscope reports many times a second. When nothing came for this long, there is none. */
const NO_GYRO_MS = 4000

function useIsBlind(isLive: boolean) {
  const isOn = useCubeOn()
  const [isBlind, setIsBlind] = useState(false)
  useEffect(() => {
    setIsBlind(false)
    if (!isOn || isLive) return
    const timer = window.setTimeout(() => setIsBlind(true), NO_GYRO_MS)
    return () => window.clearTimeout(timer)
  }, [isOn, isLive])
  return isBlind
}

/** A pair the solver turns the whole cube round for, in the slot where it lies in the hands. It counts when the cube was held still. */
export function HeldDrill() {
  usePractised('pairs', true)
  const library = useCaseLibrary(undefined)
  const puzzle = usePuzzle()
  const opener = useRef<HTMLButtonElement>(null)
  const { rotation, isOpen, setIsOpen, pose, lean, isLive, place, tip, drag } = useDrillScreen()
  const cases = useHeldCases(puzzle, library.loaded ? library.algorithms : undefined)
  const isBlind = useIsBlind(isLive)
  const held = useHeld({ puzzle, rotation, pose, cases, active: !isOpen && !isBlind, onShown: place, onRecord: library.saveAttempt, onTakeBack: library.removeAttempt })
  const { shown, remote, last, marks, isHelped } = held
  const saved = useMemo(() => savedHeld(library.attempts), [library.attempts])
  const results = useMemo(() => [...saved, ...held.fresh.filter((result) => !saved.some(({ id }) => id === result.id))], [saved, held.fresh])
  const [closed, setClosed] = useState<string>()
  const isShown = last && last.id !== closed && held.startedAt === undefined
  useDrillKeys(!isOpen, held.startedAt !== undefined, tip, held.go, held.help)
  if (library.error && !library.loaded) return <NoStorage reason={library.error} />

  const turned = remote ? isLive ? remote.turned : remote.shown : []
  const sides = reportedSides(rotation)
  const five = marks.length === FIVE && !last?.isHelped ? marks : undefined
  const words = isBlind ? 'This cube has no gyroscope, so nobody can see it turn round here. "Easy ones first" works with it.'
    : isShown ? sayHeld(last, five, last) : last ? '' : 'Solve the pair without turning the whole cube round.'
  return (
    <DrillStage
      title="Pairs held still" cubeLabel="The pair, show a way without turning round" isPressed={isHelped} onCube={held.help} drag={drag}
      above={isHelped && remote ? <Algorithm steps={remote.steps} done={remote.done} back={remote.turns ? remote.wayBack : []} /> : <Marks marks={marks} label="held still" />}
      cube={shown && { setupAlg: [rotation, shown.record.setup, ...turned].filter(Boolean).join(' '), lean, mask: { style: 'pair', top: sides.U } }}
      startedAt={held.startedAt} last={isShown ? { success: last.success, turnMs: last.ms, isPlain: last.success && !isHeld(last) } : undefined} onCloseTime={() => { if (last) setClosed(last.id) }}
      error={held.error} words={words} wordLines={2} onGo={held.go} line="Pairs  ·  held still" opener={opener} onOpen={() => setIsOpen(true)}
    >
      {isOpen && <HeldShelf results={results} cases={cases ?? []} onRemove={(id) => { held.forget(id); void library.removeAttempt(id) }} onClose={() => setIsOpen(false)} />}
    </DrillStage>
  )
}
