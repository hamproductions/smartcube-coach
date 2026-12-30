import { useCallback, useEffect, useRef, useState } from 'react'
import { css } from 'styled-system/css'
import { isWindowOpen } from '../../app/windows'
import { Cube3D } from '../solve/Cube3D'
import { Button } from '../ui/Button'
import { viewRotationForHold } from '../../domain/cubeHold'
import { defaultPreferences, readPreferences } from '../../storage/preferences'
import { generateScramble, isSolvedPattern } from '../../domain/scramble'
import {
  loadOrDeriveChecklist,
  persistChecklist,
  type ChecklistItem,
  type NotimerChecklistStore,
  type NotimerSolveModifier,
  type NotimerSolveRecord
} from '../../domain/ao1k/notimerChecklist'
import { NoTimeChecklist } from './NoTimeChecklist'
import { useOptionalCubeConnection } from '../../device/CubeConnection'
import { useScreenCube } from '../../device/screenCube'
import { Stage, algorithm, big, cubeBox, row, say } from '../train/Stage'
import { useAnyTurn, useFullTurn } from '../../device/cubeRemote'
import { Cue, SkipHint } from '../ui/CubeCue'

/** A solve on the cube on the screen, moved by the one in the hands. */
type OnCube = 'scrambled' | 'solved'

export type NotimerPracticeProps = {
  store: NotimerChecklistStore
}

async function createFreshSolve(store: NotimerChecklistStore, previousSequence: number): Promise<NotimerSolveRecord> {
  return {
    id: store.nextId(),
    sequence: previousSequence + 1,
    scramble: await generateScramble(),
    puzzleType: '3x3x3',
    solveDateTime: Date.now(),
    solveResult: 0,
    solveModifier: 'OK',
    comment: null
  }
}

export function NotimerPractice({ store }: NotimerPracticeProps) {
  const [solve, setSolve] = useState<NotimerSolveRecord>()
  const [checklist, setChecklist] = useState<ChecklistItem[]>([])
  const [modifier, setModifier] = useState<NotimerSolveModifier>('OK')
  const [isLoaded, setIsLoaded] = useState(false)
  const [rotation, setRotation] = useState(viewRotationForHold(defaultPreferences.diagramTopColor, defaultPreferences.diagramFrontColor))
  const connected = Boolean(useOptionalCubeConnection()?.handle)
  const [onCube, setOnCube] = useState<OnCube>('scrambled')
  const screen = useScreenCube(({ pattern }) => { void isSolvedPattern(pattern).then((solved) => { if (solved) setOnCube('solved') }).catch(() => undefined) })
  const { put } = screen
  const scramble = solve?.scramble
  useEffect(() => { if (scramble) void put(scramble) }, [scramble, solve?.id, put])

  useEffect(() => {
    void readPreferences().then((prefs) => setRotation(viewRotationForHold(prefs.diagramTopColor, prefs.diagramFrontColor))).catch(() => undefined)
  }, [])

  useEffect(() => {
    let cancelled = false
    const mount = async () => {
      const lastSolve = await store.getLastSolve()
      const active = lastSolve ?? (await createFreshSolve(store, -1))
      const items = await loadOrDeriveChecklist(store, active.id)
      if (cancelled) return
      if (!lastSolve) await store.putSolve(active)
      await persistChecklist(store, active.id, items)
      if (cancelled) return
      setSolve(active)
      setModifier(active.solveModifier)
      setChecklist(items)
      setIsLoaded(true)
    }
    void mount()
    return () => {
      cancelled = true
    }
  }, [store])

  /** One list after the other, and the next solve waits for the last of them. */
  const saving = useRef<Promise<unknown>>(Promise.resolve())
  const keep = useCallback((solveId: string, items: ChecklistItem[]) => {
    saving.current = saving.current.catch(() => undefined).then(() => persistChecklist(store, solveId, items))
    return saving.current
  }, [store])

  const commitCurrent = async (nextChecklist: ChecklistItem[]) => {
    if (!solve) return
    setChecklist(nextChecklist)
    await keep(solve.id, nextChecklist)
  }

  /** A second press while the next solve is made would store two solves with one number. */
  const isGoingOn = useRef(false)
  const goToNext = useCallback(async () => {
    if (!solve || isGoingOn.current) return
    isGoingOn.current = true
    try {
      await saving.current.catch(() => undefined)
      const existingNext = await store.getNextSolve(solve.sequence)
      const nextSolve = existingNext ?? (await createFreshSolve(store, solve.sequence))
      const items = await loadOrDeriveChecklist(store, nextSolve.id)
      if (!existingNext) await store.putSolve(nextSolve)
      await keep(nextSolve.id, items)
      setSolve(nextSolve)
      setModifier(nextSolve.solveModifier)
      setChecklist(items)
      setOnCube('scrambled')
    } finally {
      isGoingOn.current = false
    }
  }, [solve, store, keep])
  useAnyTurn(connected && onCube === 'solved', () => void goToNext())
  useFullTurn(connected && onCube !== 'solved', () => void goToNext(), `${solve?.id}-${onCube}`)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null
      if (target && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(target.tagName)) return
      if ((event.code !== 'Space' && event.key !== 'Enter') || isWindowOpen()) return
      event.preventDefault()
      void goToNext()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goToNext])

  const goToPrevious = async () => {
    if (!solve) return
    await saving.current.catch(() => undefined)
    const previous = await store.getPreviousSolve(solve.sequence)
    if (!previous) return
    const items = await loadOrDeriveChecklist(store, previous.id)
    setSolve(previous)
    setModifier(previous.solveModifier)
    setChecklist(items)
    setOnCube('scrambled')
  }

  const updateModifier = async (next: NotimerSolveModifier) => {
    if (!solve) return
    const updated = { ...solve, solveModifier: next }
    setModifier(next)
    setSolve(updated)
    await store.putSolve(updated)
  }

  if (!isLoaded || !solve) return <p className={css({ color: 'inkVariant', fontSize: 'sm' })}>Loading your checklist…</p>

  const done = connected && onCube === 'solved'
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '5' })}>
      <Stage label="Solve" tone={done ? 'right' : connected ? 'turn' : 'calm'} cube={<div className={cubeBox}><Cube3D setupAlg={connected ? screen.alg : solve.scramble} viewRotation={rotation} /></div>}>
        <span className={css({ fontSize: 'md', color: 'inkVariant', fontVariantNumeric: 'tabular-nums' })}>Solve {solve.sequence + 1}</span>
        <h2 className={big}>{done ? 'Now check your list.' : 'Solve it slowly.'}</h2>
        {!connected && <p aria-label="Scramble" className={algorithm}>{solve.scramble}</p>}
        <p className={say}>There is no timer. Go through the list before you start and after you finish.</p>
        <div role="group" aria-label="Result" className={css({ display: 'inline-flex', gap: '3px', p: '4px', bg: 'body', borderRadius: 'sticker' })}>
          {(['OK', '+2', 'DNF'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={modifier === option}
              onClick={() => updateModifier(option)}
              className={css({ px: '4', minH: '11', borderRadius: '9px', bg: 'key', color: 'onBodyDim', fontSize: 'sm', fontWeight: 'semibold', cursor: 'pointer', _hover: { color: 'onBody' }, '&[aria-pressed=true]': { bg: 'face', color: 'onFace' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink' } })}
            >{option}</button>
          ))}
        </div>
        <div className={row}>
          <Button variant="solid" onClick={() => void goToNext()}>Next solve {(!connected || done) && <Cue hotkey="Space" />}</Button>
          <Button disabled={solve.sequence === 0} onClick={() => void goToPrevious()}>Previous solve</Button>
        </div>
        {!done && <SkipHint />}
      </Stage>
      <div className={css({ display: 'grid', gap: '5', gridTemplateColumns: { base: '1fr', md: 'repeat(2, minmax(0, 1fr))' }, alignItems: 'start' })}>
        <NoTimeChecklist items={checklist} location="pre" onChange={commitCurrent} makeId={store.nextId} />
        <NoTimeChecklist items={checklist} location="post" onChange={commitCurrent} makeId={store.nextId} />
      </div>
    </div>
  )
}
