import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { css } from 'styled-system/css'
import { isLetterKeyOff, useLetterKeys } from '../../../app/letterKeys'
import { isWindowOpen } from '../../../app/windows'
import { useCubeOn, useCubeTurns } from '../../../device/cubeRemote'
import { reportedSides, type Side } from '../../../domain/cubeHold'
import { SideKey } from '../../ui/CubeCue'
import { solverMove } from '../cases/caseState'
import { useHoldRotation } from '../cases/hooks'
import type { AnswerInput } from './attempt'
import { CHOICE_KEYS, layerIds, type PositionLayer } from './positions'

export type ChoiceMark = 'correct' | 'wrong' | undefined

export function useChoiceKeys(ids: string[], active: boolean, onPick: (id: string, input: AnswerInput) => void) {
  useEffect(() => {
    if (!active) return
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey || isLetterKeyOff(event) || isWindowOpen()) return
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return
      const index = CHOICE_KEYS.indexOf(event.key)
      if (index < 0 || index >= ids.length) return
      event.preventDefault()
      onPick(ids[index], 'keyboard')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ids, active, onPick])
}

const OPPOSITE: Record<string, string> = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' }

/** A place on the cube is named by its sides, so turning those sides names it. */
export function useSideAnswer(ids: string[], active: boolean, onPick: (id: string, input: AnswerInput) => void, quick = false) {
  const rotation = useHoldRotation()
  const [sides, setSides] = useState('')
  const known = useRef('')
  const size = ids[0]?.length ?? 2
  const key = ids.join(' ')
  useEffect(() => { known.current = ''; setSides('') }, [active, key])
  useCubeTurns(active, (_side, move) => {
    const side = solverMove(move, rotation)[0]
    if (known.current.includes(side)) return
    const kept = [...known.current].filter((entry) => entry !== OPPOSITE[side]).join('')
    const next = `${kept}${side}`.slice(-size)
    known.current = next
    setSides(next)
    const id = next.length === size ? ids.find((entry) => [...entry].every((letter) => next.includes(letter))) : undefined
    if (id) onPick(id, 'smart-cube')
  }, quick ? 0 : undefined)
  return sides
}

function SideProgress({ sides, size }: { sides: string; size: number }) {
  const colours = reportedSides(useHoldRotation())
  return (
    <p role="status" className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '3', fontSize: { base: 'md', md: 'lg' }, fontWeight: 'medium' })}>
      Turn the {size === 3 ? 'three' : 'two'} sides it sits on.
      <span className={css({ display: 'flex', gap: '1.5' })}>
        {Array.from({ length: size }, (_, index) => sides[index]
          ? <SideKey key={index} side={colours[sides[index] as Side]} size={36} />
          : <span key={index} className={css({ w: '9', h: '9', borderRadius: '10px', borderWidth: '3px', borderStyle: 'dashed', borderColor: 'ink' })} />)}
      </span>
    </p>
  )
}

/** One side of the cube for each choice, in the solver's own hold. */
export function useChoiceSides(ids: readonly string[], sides: readonly Side[] | undefined, active: boolean, onPick: (id: string, input: AnswerInput) => void, byColour = false) {
  const rotation = useHoldRotation()
  const cube = useCubeOn()
  const map = useMemo(() => reportedSides(rotation), [rotation])
  useCubeTurns(active && Boolean(sides), (side, move) => {
    const turned = byColour ? side : solverMove(move, rotation)[0]
    const index = sides?.indexOf(turned as Side) ?? -1
    if (index >= 0 && ids[index]) onPick(ids[index], 'smart-cube')
  })
  return cube && sides ? sides.map((side) => (byColour ? side : map[side])) : undefined
}

const inputOf = (event: MouseEvent) => (event.detail === 0 ? 'keyboard' : 'pointer')

const choiceStyle = css.raw({
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '2',
  minW: 'touch',
  minH: 'touch',
  px: '2',
  borderRadius: 'control',
  borderWidth: '2px',
  borderColor: 'transparent',
  bg: 'container',
  color: 'ink',
  fontSize: 'md',
  fontWeight: 'semibold',
  cursor: 'pointer',
  transition: 'border-color 0.12s ease, background-color 0.12s ease',
  _hover: { borderColor: 'ink' },
  _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' },
  _disabled: { cursor: 'not-allowed', _hover: { borderColor: 'transparent' } }
})

const markStyle = {
  correct: css.raw({ bg: 'go', borderColor: 'body', color: 'body', _disabled: { _hover: { borderColor: 'body' } } }),
  wrong: css.raw({ bg: 'body', borderColor: 'body', color: 'onBody', textDecoration: 'line-through', _disabled: { _hover: { borderColor: 'body' } } })
}

const dimStyle = css.raw({ opacity: '0.45' })

const keyClass = css({ position: 'absolute', top: '0.5', left: '1', fontSize: '2xs', color: 'inkVariant', lineHeight: '1.3' })

export function ChoiceButton({ id, shortcut, side, active, mark, onPick, children, label }: { id: string; shortcut?: string; side?: Side; active: boolean; mark?: ChoiceMark; onPick: (id: string, input: AnswerInput) => void; children: ReactNode; label?: string }) {
  const hasKeys = useLetterKeys()
  return (
    <button
      type="button"
      aria-label={label}
      aria-keyshortcuts={hasKeys ? shortcut : undefined}
      disabled={!active}
      onClick={(event) => onPick(id, inputOf(event))}
      className={css(choiceStyle, mark ? markStyle[mark] : undefined, !active && !mark ? dimStyle : undefined)}
    >
      {shortcut && active && hasKeys ? <span aria-hidden className={keyClass}>{shortcut}</span> : null}
      {side && active ? <SideKey side={side} /> : null}
      {children}
    </button>
  )
}

export function markFor(id: string, expected?: string, picked?: string): ChoiceMark {
  if (expected === undefined) return undefined
  if (id === expected) return 'correct'
  if (id === picked) return 'wrong'
  return undefined
}

export function PositionPicker({ label, layers, active, onPick, expected, picked, quick }: { quick?: boolean; label: string; layers: PositionLayer[]; active: boolean; onPick: (id: string, input: AnswerInput) => void; expected?: string; picked?: string }) {
  const ids = layerIds(layers)
  const cube = useCubeOn()
  useChoiceKeys(ids, active, onPick)
  const sides = useSideAnswer(ids, active && cube, onPick, quick)
  return (
    <div role="group" aria-label={label} className={css({ display: 'grid', gap: '3' })}>
      {active && cube ? <SideProgress sides={sides} size={ids[0].length} /> : null}
      <div className={css({ display: 'flex', flexWrap: 'wrap', columnGap: { base: '3', md: '6' }, rowGap: '3' })}>
        {layers.map((layer) => (
          <div key={layer.name} className={css({ display: 'grid', gap: '1.5', justifyItems: 'center' })}>
            <span className={css({ fontSize: 'sm', fontWeight: 'medium' })}>{layer.name}</span>
            <div className={css({ display: 'grid', gridTemplateColumns: 'repeat(3, 48px)', gridTemplateRows: 'repeat(3, 48px)', gap: '3px', p: '5px', borderRadius: 'sticker', bg: 'body' })}>
              {layer.centre ? <span aria-hidden className={css({ gridRow: '2', gridColumn: '2', display: 'grid', placeItems: 'center', fontSize: 'xs', color: 'onBodyDim' })}>{layer.centre}</span> : null}
              {layer.cells.map((position) => (
                <div key={position.id} style={{ gridRow: position.row + 1, gridColumn: position.col + 1 }} className={css({ display: 'grid' })}>
                  <ChoiceButton id={position.id} shortcut={CHOICE_KEYS[ids.indexOf(position.id)]} active={active} mark={markFor(position.id, expected, picked)} onPick={onPick}>
                    {position.id}
                  </ChoiceButton>
                </div>
              ))}
            </div>
            <span className={css({ fontSize: 'xs', color: 'inkVariant' })}>Front</span>
          </div>
        ))}
      </div>
      <span className={css({ fontSize: 'xs', color: 'inkVariant' })}>Each layer seen from above.</span>
    </div>
  )
}

export function ChoiceRow({ label, choices, sides, byColour, active, onPick, expected, picked, render }: { label: string; choices: readonly string[]; sides?: readonly Side[]; byColour?: boolean; active: boolean; onPick: (id: string, input: AnswerInput) => void; expected?: string; picked?: string; render?: (id: string) => ReactNode }) {
  useChoiceKeys(choices as string[], active, onPick)
  const keys = useChoiceSides(choices, sides, active, onPick, byColour)
  return (
    <div role="group" aria-label={label} className={css({ display: 'grid', gridTemplateColumns: { base: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(8.5rem, 1fr))' }, gap: '2.5' })}>
      {choices.map((choice, index) => (
        <ChoiceButton key={choice} id={choice} shortcut={keys ? undefined : CHOICE_KEYS[index]} side={keys?.[index]} active={active} mark={markFor(choice, expected, picked)} onPick={onPick}>
          {render ? render(choice) : choice}
        </ChoiceButton>
      ))}
    </div>
  )
}
