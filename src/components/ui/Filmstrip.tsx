import { useEffect, useMemo, useState } from 'react'
import { css } from 'styled-system/css'
import { slotView, type Slot } from '../../domain/caseArt'
import { filmstrip, type Frame } from '../../domain/filmstrip'
import { fingerTricks } from '../../domain/hands/fingerTricks'
import { MotionList } from './Hands'
import { DIM, HEX, type ColorScheme } from './LastLayerDiagram'
import { CubePicture } from './SlotDiagram'
import { useColourScheme } from './useColourScheme'

const FAR = [0, 1, 2]

/** On the far sides only a piece of a pair is worth showing. */
const paint = (frame: Frame, scheme: ColorScheme, slot: Slot) => {
  const view = slotView(slot)
  const far = new Set(FAR.flatMap((position) => [view.back(position), view.left(position)]))
  return (facelet: number) => {
    const shown = frame.stickers[facelet]
    const letter = shown.toUpperCase() as keyof ColorScheme
    const ofTheTop = letter === 'U' || shown !== letter
    return letter in scheme && !(ofTheTop && far.has(facelet)) ? HEX[scheme[letter]] : DIM
  }
}

/** Green stays in front. A slot on the left is looked at from the front left, any other from the front right. */
const viewOf = (slot: string | undefined): Slot => (/L$/i.test(slot ?? '') ? 'FL' : 'FR')

/** An algorithm to picture in the head: the cube before it, and again after each motion of the hands. */
export function Filmstrip({ setup, algorithm, slot, sides, size = 132 }: { setup: string; algorithm: string; slot?: string; sides?: boolean; size?: number }) {
  const view = viewOf(slot)
  const [frames, setFrames] = useState<Frame[]>([])
  const scheme = useColourScheme()
  useEffect(() => {
    let cancelled = false
    void filmstrip(setup, algorithm, sides).then((next) => { if (!cancelled) setFrames(next) }).catch(() => { if (!cancelled) setFrames([]) })
    return () => { cancelled = true }
  }, [setup, algorithm, sides])
  const motions = useMemo(() => { try { return fingerTricks(algorithm) } catch { return [] } }, [algorithm])
  if (!frames.length) return null
  let turned = 0
  return (
    <ol className={css({ listStyle: 'none', m: '0', p: '6px', bg: 'body', borderRadius: 'card', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 184px), 1fr))', gap: '6px' })}>
      {frames.map((frame, index) => {
        const hands = motions.slice(turned, turned += frame.moves.length)
        return (
          <li key={index} className={css({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2', p: '3', pb: '4', bg: 'container', color: 'ink', borderRadius: 'sticker', textAlign: 'center' })}>
            <strong className={css({ fontSize: 'lg', lineHeight: '1.25', fontWeight: 'bold', wordSpacing: '0.12em' })}>{frame.moves.join(' ') || 'Start'}</strong>
            <CubePicture colourOf={paint(frame, scheme, view)} slot={view} size={size} label={index ? `The cube after ${frame.moves.join(' ')}` : 'The cube before the first turn'} />
            <span className={css({ fontSize: 'sm', lineHeight: '1.35', color: 'inkVariant' })}>{frame.run && <span className={css({ display: 'block', color: 'ink', fontWeight: 'semibold' })}>{frame.run}</span>}{frame.note}</span>
            {hands.length > 0 && <MotionList motions={hands} />}
          </li>
        )
      })}
    </ol>
  )
}
