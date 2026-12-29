import { useEffect, useId, useMemo, useState } from 'react'
import { css } from 'styled-system/css'
import { chunks } from '../../../domain/triggers'
import type { Motion } from '../../../domain/hands/fingerTricks'
import { heldSetup } from '../../../domain/heldSetup'
import { Cube3D } from '../../solve/Cube3D'
import { tokens } from '../../train/cases/caseState'
import { useHoldRotation } from '../../train/cases/hooks'
import { HandPicture, inOneMotion } from '../../ui/HandPicture'
import { primaryRaw, secondaryRaw } from '../../ui/Page'
import { SlotDiagram } from '../../ui/SlotDiagram'
import { useLiveCube } from './liveCubes'
import { useColourScheme } from '../../ui/useColourScheme'

const TURN_MS = 550
/** The cube needs a moment to be drawn before its first turn can be seen. */
const WAKE_MS = 900

const turnRaw = css.raw({ px: '0.26em', borderRadius: '0.28em', borderWidth: '0.09em', borderColor: 'transparent', fontWeight: 'semibold' })
const turnLook = {
  done: css.raw({ color: 'inkVariant', textDecoration: 'underline', textDecorationColor: 'outline', textUnderlineOffset: '0.25em' }),
  next: css.raw({ bg: 'face', borderColor: 'body', color: 'onFace', fontWeight: 'bold' }),
  ahead: css.raw({})
}

function TurnLine({ moves, done }: { moves: string[]; done: number }) {
  let index = -1
  return (
    <p aria-label={`Turns: ${moves.join(' ')}`} className={css({ display: 'flex', flexWrap: 'wrap', columnGap: '0.55em', rowGap: '0.15em', ml: '-0.3em', fontSize: { base: '20px', md: '22px' }, lineHeight: '1.35', fontVariantNumeric: 'tabular-nums' })}>
      {chunks(moves.join(' ')).map((chunk, position) => (
        <span key={position} className={css({ display: 'inline-flex', flexWrap: 'wrap', columnGap: '0.08em' })}>
          {chunk.moves.map((move) => {
            index += 1
            const look = index < done ? 'done' : index === done ? 'next' : 'ahead'
            return <span key={index} data-turn={look} className={css(turnRaw, turnLook[look])}>{move}</span>
          })}
        </span>
      ))}
    </p>
  )
}

const small = css.raw({ px: '3', minW: '0' })
const spent = css.raw({ opacity: '0.45', cursor: 'default' })

/**
 * Turns played on a cube by its own buttons, once. `ready` shows the cube right away, otherwise a
 * drawing stands in for it until it is played.
 */
export function TurnPlayer({ setup, moves, name, ready = false, hands, onStep }: { setup: string; moves: string; name: string; ready?: boolean; /** What the hands do at each turn. */ hands?: Motion[]; onStep?: (done: number) => void }) {
  const id = useId()
  const rotation = useHoldRotation()
  const scheme = useColourScheme()
  const cube = useLiveCube(id)
  const live = ready || cube.live
  const [done, setDone] = useState(0)
  const [playing, setPlaying] = useState(false)
  const turns = useMemo(() => tokens(moves), [moves])
  const start = useMemo(() => [rotation, ...tokens(heldSetup(setup))].filter(Boolean).join(' '), [rotation, setup])

  useEffect(() => { setDone(0); setPlaying(false) }, [moves, setup])
  useEffect(() => { if (!live) { setDone(0); setPlaying(false) } }, [live])
  useEffect(() => {
    if (!playing) return
    if (done >= turns.length) { setPlaying(false); return }
    const timer = window.setTimeout(() => setDone((count) => count + 1), done === 0 ? WAKE_MS : TURN_MS)
    return () => window.clearTimeout(timer)
  }, [playing, done, turns.length])

  useEffect(() => { onStep?.(done) }, [done, onStep])

  const ended = done >= turns.length
  const play = () => {
    cube.wake()
    if (ended) setDone(0)
    setPlaying((value) => !value)
  }
  const step = (by: number) => {
    cube.wake()
    setPlaying(false)
    setDone((count) => Math.min(turns.length, Math.max(0, count + by)))
  }
  const says = (word: string) => `${word}: ${name}`

  return (
    <div role="group" aria-label={name} className={css({ display: 'flex', flexDirection: 'column', gap: '3', minW: '0' })}>
      <div role="img" aria-label={`${name}, after ${done} of ${turns.length} turns`} className={css({ alignSelf: 'center', w: 'full', maxW: '260px', aspectRatio: '1', display: 'grid', placeItems: 'center' })}>
        {live ? <Cube3D setupAlg={[start, ...turns.slice(0, done)].join(' ')} /> : <SlotDiagram setup={setup} style="full" slot="FR" size={236} scheme={scheme} label={name} />}
      </div>
      {hands && <div className={css({ alignSelf: 'center', minH: '129px', display: 'grid', placeItems: 'center' })}>{hands[done] && <HandPicture motions={inOneMotion(hands).find((group) => group.includes(hands[done]))!} width={210} />}</div>}
      <TurnLine moves={turns} done={done} />
      <div className={css({ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '2', _print: { display: 'none' } })}>
        <button type="button" onClick={play} aria-label={says(playing ? 'Pause' : ended ? 'Play again' : 'Play')} className={css(primaryRaw, small)}>{playing ? 'Pause' : ended ? 'Play again' : 'Play'}</button>
        <button type="button" onClick={() => step(1)} aria-disabled={ended} aria-label={says('Next move')} className={css(secondaryRaw, small, ended && spent)}>Next move</button>
        <button type="button" onClick={() => step(-1)} aria-disabled={done === 0} aria-label={says('Back')} className={css(secondaryRaw, small, done === 0 && spent)}>Back</button>
        <button type="button" onClick={() => step(-turns.length)} aria-disabled={done === 0} aria-label={says('Start again')} className={css(secondaryRaw, small, done === 0 && spent)}>Start again</button>
      </div>
    </div>
  )
}
