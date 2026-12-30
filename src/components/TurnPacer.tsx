import { useCallback, useEffect, useRef, useState } from 'react'
import { css } from 'styled-system/css'
import { isWindowOpen } from '../app/windows'
import { Metronome, bpmToIntervalMs } from '../domain/tools/metronome'
import { subscribeResolvedMoves } from '../device/CubeConnection'
import { useCubeOn, useCubeTurns } from '../device/cubeRemote'
import { Button } from './ui/Button'
import { Cue } from './ui/CubeCue'
import { Stage, big, row, say } from './train/Stage'

const PRESETS = [1, 1.5, 2, 2.5, 3, 4, 5, 6].map((tps) => tps * 60)

const chip = css({
  minH: '48px', px: '4', borderRadius: '9px', flexShrink: '0', bg: 'key', color: 'onBodyDim', cursor: 'pointer', fontSize: 'md', fontWeight: 'semibold', fontVariantNumeric: 'tabular-nums',
  _hover: { color: 'onBody' }, _focusVisible: { outline: '3px solid', outlineColor: 'currentColor', outlineOffset: '-3px' },
  '&[aria-pressed=true]': { bg: 'face', color: 'onFace' }
})

const RATE_KEY = 'pacer:bpm'
const STILL_MS = 4000
/** The turn that starts the beat comes a moment before the beat itself. */
const TOLD_BY_TURN_MS = 200

function storedRate() {
  try {
    const value = Number(window.localStorage.getItem(RATE_KEY))
    return PRESETS.includes(value) ? value : 60
  } catch { return 60 }
}

export function TurnPacer() {
  const metronome = useRef<Metronome>(undefined)
  const [bpm, setBpm] = useState(storedRate)
  const [running, setRunning] = useState(false)
  const [sound, setSound] = useState(false)
  const [beat, setBeat] = useState(0)
  const [turns, setTurns] = useState<number[]>([])
  const beats = useRef<number[]>([])
  const soundRef = useRef(sound)
  soundRef.current = sound

  useEffect(() => {
    if (!running) return
    const interval = bpmToIntervalMs(bpm)
    const tick = () => {
      beats.current = [...beats.current, performance.now()].slice(-64)
      setBeat((count) => count + 1)
      if (soundRef.current && typeof AudioContext !== 'undefined') {
        metronome.current ??= new Metronome({ bpm })
        metronome.current.playTick()
      }
    }
    tick()
    const timer = setInterval(tick, interval)
    return () => clearInterval(timer)
  }, [running, bpm])

  const lastTurn = useRef(0)
  useEffect(() => subscribeResolvedMoves(() => {
    lastTurn.current = performance.now()
    setTurns((existing) => [...existing, performance.now()].slice(-60))
  }), [])

  const chooseRate = (next: number) => {
    setBpm(next)
    try { window.localStorage.setItem(RATE_KEY, String(next)) } catch { return }
  }

  const toggle = useCallback(() => {
    setRunning((value) => {
      if (value) return false
      beats.current = []
      setTurns([])
      return true
    })
  }, [])

  const cube = useCubeOn()
  useCubeTurns(cube && !running, toggle)
  useEffect(() => {
    if (!running || !cube) return
    const startedAt = performance.now()
    const timer = setInterval(() => { if (lastTurn.current >= startedAt - TOLD_BY_TURN_MS && performance.now() - Math.max(lastTurn.current, startedAt) > STILL_MS) toggle() }, 500)
    return () => clearInterval(timer)
  }, [running, cube, toggle])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null
      if (target && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(target.tagName)) return
      if (event.code !== 'Space' || isWindowOpen()) return
      event.preventDefault()
      toggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle])

  const interval = bpmToIntervalMs(bpm)
  const recent = turns.filter((at) => at > performance.now() - 10_000)
  const onBeat = recent.filter((at) => beats.current.some((beatAt) => Math.abs(at - beatAt) <= interval * 0.25)).length
  const actualTps = recent.length > 1 ? (recent.length - 1) / ((recent[recent.length - 1] - recent[0]) / 1000) : undefined

  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '5' })}>
      <div role="group" aria-label="Rate" className={css({ alignSelf: 'flex-start', display: 'flex', gap: '3px', p: '4px', bg: 'body', borderRadius: 'sticker', overflowX: 'auto', maxW: 'full' })}>
        {PRESETS.map((preset) => (
          <button key={preset} type="button" className={chip} aria-pressed={preset === bpm} onClick={() => chooseRate(preset)}>{(preset / 60).toFixed(1)} TPS</button>
        ))}
      </div>

      <Stage label="Pacer" tone={running ? 'turn' : 'calm'} cube={(
        <div aria-hidden className={css({ position: 'relative', w: { base: '12rem', md: '20rem' }, aspectRatio: '1', display: 'grid', placeItems: 'center' })}>
          <span
            key={beat}
            className={css({ position: 'absolute', inset: '0', borderRadius: '18%', bg: 'body', animation: running ? 'pacerPulse 360ms ease-out' : 'none', _motionReduce: { animation: 'none' } })}
          />
          <strong className={css({ position: 'relative', color: running ? 'cube.d' : 'onBody', fontSize: { base: '80px', md: '136px' }, fontWeight: 'heavy', lineHeight: '1', letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums' })}>{(bpm / 60).toFixed(1)}</strong>
        </div>
      )}>
        <h2 className={big}>{running ? 'One turn per beat.' : 'Land every turn on the beat.'}</h2>
        <p className={say}>{cube ? (running ? 'Stop turning and the beat stops too.' : 'Start turning and the beat starts with you. If you cannot keep up, pick a slower rate.') : 'Set it just under the rate you turn at now.'}</p>
        <p className={css({ fontSize: 'sm', color: 'inkVariant', fontVariantNumeric: 'tabular-nums' })}>{(60_000 / interval).toFixed(0)} beats per minute, {Math.round(interval)} ms apart</p>
        <div className={row}>
          <Button variant="solid" onClick={toggle}>{running ? 'Stop pacer' : <>Start pacer <Cue hotkey="Space" /></>}</Button>
          <Button aria-pressed={sound} onClick={() => setSound((value) => !value)}>{sound ? 'Sound on' : 'Sound off'}</Button>
        </div>
        <section aria-label="Your turning" className={css({ display: 'flex', flexWrap: 'wrap', columnGap: '10', rowGap: '4', pt: '2' })}>
          <Stat title="Your rate, last 10 s" value={actualTps === undefined ? '–' : `${actualTps.toFixed(1)} TPS`} />
          <Stat title="Turns on the beat" value={recent.length ? `${Math.round((onBeat / recent.length) * 100)}%` : '–'} />
        </section>
      </Stage>
    </div>
  )
}

function Stat({ title, value }: { title: string; value: string }) {
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '0.5' })}>
      <span className={css({ fontSize: 'sm', color: 'inkVariant' })}>{title}</span>
      <strong className={css({ fontSize: '2xl', lineHeight: '1.1', fontWeight: 'heavy', fontVariantNumeric: 'tabular-nums' })}>{value}</strong>
    </div>
  )
}
