import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { css, cx } from 'styled-system/css'
import { DASH } from '../../ui/Page'
import { generateFreePairPrompt, gradeFreePair, type FreePairMode, type FreePairPrompt } from '../../../domain/freePair'
import type { TrainerAttempt } from '../../../domain/models'
import { repositories } from '../../../storage/database'
import { Button } from '../../ui/Button'
import { freePairAttempt } from './attempts'
import { faceMoves } from './frame'
import { CubeStage, Key, Segmented, SessionStrip, focusRing, labelClass, numberClass, seconds, useKeys } from './parts'
import { SLOT_LABEL } from './queue'
import { readChoice, writeChoice } from './remember'
import { CHOICE_KEYS } from '../lookahead/positions'
import { useOptionalCubeConnection } from '../../../device/CubeConnection'
import { useCubeFreePair } from './useCubeFreePair'
import { Cue, SkipHint } from '../../ui/CubeCue'
import { useAnyTurn, useFullTurn } from '../../../device/cubeRemote'
import { Stage, algorithm, big, row, say } from '../Stage'

const MODES: FreePairMode[] = ['normal', '2gen']
const MODE_LABEL: Record<FreePairMode, string> = { normal: 'Normal', '2gen': '2gen' }
const MODE_KEY = 'free-pair:mode'

const promptFor = (round: number, mode: FreePairMode) => generateFreePairPrompt(`free-pair-${String(round).padStart(3, '0')}`, mode)

const slotName = (prompt: FreePairPrompt) => SLOT_LABEL[prompt.slot].toLowerCase()

function explanation(prompt: FreePairPrompt, answer: number) {
  if (gradeFreePair(prompt, answer)) return `${prompt.options[answer]} leaves the ${slotName(prompt)} pair free: finish with ${prompt.finishes[answer]}.`
  const normal = prompt.mode === '2gen' ? prompt.normalFinishes[answer] : null
  if (normal) return `Free in normal mode with ${normal}, but 2gen rejects that finish.`
  return `The ${slotName(prompt)} pair is not free after ${prompt.options[answer]}.`
}

type Result = { success: boolean; ms: number }

export function FreePairDrill({ startRound }: { startRound?: number }) {
  const [mode, setMode] = useState<FreePairMode>(() => readChoice(MODE_KEY, MODES, 'normal'))
  const [round, setRound] = useState(() => startRound ?? 1 + Math.floor(Math.random() * 900))
  const prompt = useMemo(() => promptFor(round, mode), [round, mode])
  const [answer, setAnswer] = useState<number | null>(null)
  const [startedAt, setStartedAt] = useState(() => performance.now())
  const [results, setResults] = useState<Result[]>([])
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')
  const nextButton = useRef<HTMLButtonElement>(null)

  const answered = answer !== null
  const connected = Boolean(useOptionalCubeConnection()?.handle)
  const pickRef = useRef<(index: number, input: TrainerAttempt['input']) => void>(() => undefined)
  const onCube = useCubeFreePair(prompt, connected, answered, (index) => pickRef.current(index, 'smart-cube'))
  const working = prompt ? prompt.options.map((_, index) => gradeFreePair(prompt, index)) : []
  const shown = prompt && answered ? (working[answer] ? answer : working.findIndex(Boolean)) : -1
  const base = prompt ? `z2 ${prompt.setup}` : 'z2'
  const played = prompt && shown >= 0 ? [...faceMoves(prompt.options[shown]), ...faceMoves(prompt.finishes[shown] ?? '')].join(' ') : ''
  const setupAlg = playing && played ? `${base} ${played}` : base

  useEffect(() => {
    if (!answered) return
    nextButton.current?.focus()
    setPlaying(false)
    const timer = window.setTimeout(() => setPlaying(true), 450)
    return () => window.clearTimeout(timer)
  }, [answered, round])

  const nextPosition = () => {
    setAnswer(null)
    setPlaying(false)
    setRound((value) => value + 1)
    setStartedAt(performance.now())
  }

  const changeMode = (next: FreePairMode) => {
    if (next === mode) return
    writeChoice(MODE_KEY, next)
    setMode(next)
    setAnswer(null)
    setPlaying(false)
    setStartedAt(performance.now())
  }

  const pick = (index: number, input: TrainerAttempt['input']) => {
    if (!prompt || answered || index >= prompt.options.length) return
    const endedAt = performance.now()
    const attempt = freePairAttempt(prompt, index, startedAt, endedAt, input)
    setAnswer(index)
    setResults((current) => [...current, { success: Boolean(attempt.answerCorrect), ms: attempt.totalMs }])
    void repositories.attempts.put(attempt).catch(() => setError('Could not save this answer'))
  }

  pickRef.current = pick

  const replay = () => {
    setPlaying(false)
    window.setTimeout(() => setPlaying(true), 350)
  }

  useKeys((event) => {
    if (!prompt) return false
    if (!answered) {
      const index = CHOICE_KEYS.indexOf(event.key)
      if (index < 0 || index >= prompt.options.length) return false
      pick(index, 'keyboard')
      return true
    }
    if (event.key === ' ' || event.key === 'Enter') {
      nextPosition()
      return true
    }
    return false
  })

  useAnyTurn(connected && answered, nextPosition)
  useFullTurn(connected && !answered, nextPosition, `${round}-${onCube.phase}`)

  const correct = results.filter((result) => result.success).length
  const success = answered && prompt ? working[answer] : false

  return (
    <div className={css({ display: 'grid', gap: '6' })}>
      <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '3' })}>
        <span className={labelClass}>Finishes</span>
        <Segmented label="Finishes" options={MODES} value={mode} onChange={changeMode} labels={MODE_LABEL} />
        <span className={css({ fontSize: 'xs', color: 'inkVariant' })}>{mode === '2gen' ? 'R and U turns only, free pair in back right.' : 'Any slot, any free insert.'}</span>
      </div>

      {prompt ? (
        <Stage
          label="Position"
          tone={answered ? (success ? 'right' : 'wrong') : connected && onCube.phase !== 'answer' ? 'calm' : 'turn'}
          cube={<CubeStage setupAlg={setupAlg} caption={answered && shown >= 0 ? `Playing ${prompt.options[shown]}, then ${prompt.finishes[shown]}` : 'White cross on the bottom, front right pair to finish'} />}
        >
            <header className={css({ display: 'grid', gap: '1.5' })}>
              <h2 className={labelClass}>Front right pair</h2>
              <p className={css({ fontSize: { base: 'lg', md: '32px' }, lineHeight: '1.1', fontWeight: 'heavy', letterSpacing: '-0.02em' })}>Solve front right so the {slotName(prompt)} pair is free.</p>
            </header>

            {answered ? (
              <section aria-live="polite" className={css({ display: 'grid', gap: '3' })}>
                <strong className={big}>{success ? 'Free' : 'Not free'}</strong>
                <p className={say}>{explanation(prompt, answer)}</p>
                <p className={css({ fontSize: 'sm' })}>Working: <span className={numberClass}>{prompt.options.filter((_, index) => working[index]).join(', or ')}</span></p>
                <div className={row}>
                  <Button ref={nextButton} variant="solid" onClick={nextPosition}>Next position <Cue hotkey="Space" /></Button>
                  <Button onClick={replay}>Replay</Button>
                </div>
              </section>
            ) : null}

            {connected && !answered && (
              <section aria-label="On your cube" aria-live="polite" className={css({ display: 'grid', gap: '2' })}>
                {onCube.phase === 'routing' && <p className={say}>Working out the turns from your cube...</p>}
                {onCube.phase === 'setup' && (
                  <>
                    <span className={say}>Hold white on the bottom, green in front, and set it up:</span>
                    <p className={algorithm}>{onCube.route?.join(' ')}</p>
                  </>
                )}
                {onCube.phase === 'answer' && <p className={say}>{onCube.offOptions ? 'That does not match any option. Turn it back and try one of the listed finishes.' : 'Now turn the finish you would use. The cube picks the option.'}</p>}
              </section>
            )}

            <div role="group" aria-label="Finish options" className={css({ display: 'grid', gap: '1.5', gridTemplateColumns: { base: '1fr', xl: 'repeat(2, minmax(0, 1fr))' }, w: 'full' })}>
              {prompt.options.map((option, index) => {
                const chosen = answer === index
                const works = answered && working[index]
                return (
                  <button
                    key={`${round}-${index}`}
                    type="button"
                    aria-label={`Option ${index + 1}, ${option}`}
                    aria-keyshortcuts={CHOICE_KEYS[index]}
                    disabled={answered}
                    onClick={(event: MouseEvent) => pick(index, event.detail === 0 ? 'keyboard' : 'pointer')}
                    className={css(
                      { display: 'flex', alignItems: 'center', gap: '3', minH: '12', px: '3', py: '1.5', textAlign: 'left', borderRadius: 'control', borderWidth: '2px', borderColor: 'transparent', bg: 'container', color: 'ink', cursor: 'pointer', transition: 'border-color 0.12s ease', _hover: { borderColor: 'ink' }, _disabled: { cursor: 'not-allowed', _hover: { borderColor: 'transparent' } }, ...focusRing },
                      answered && !chosen && !works && { opacity: '0.45' },
                      works && { borderColor: 'body', _disabled: { _hover: { borderColor: 'body' } } },
                      chosen && works && { bg: 'face', color: 'onFace', borderColor: 'body' },
                      chosen && !works && { bg: 'body', color: 'onBody', borderColor: 'body', textDecoration: 'line-through', _disabled: { _hover: { borderColor: 'body' } } }
                    )}
                  >
                    <span aria-hidden className={cx(numberClass, css({ display: 'grid', placeItems: 'center', w: '7', h: '7', flexShrink: 0, borderRadius: '8px', bg: 'body', color: 'onBody', fontSize: 'xs', fontWeight: 'bold' }))}>{index + 1}</span>
                    <span className={cx(numberClass, css({ fontSize: 'md', fontWeight: 'medium', wordSpacing: '0.16em' }))}>{option}</span>
                  </button>
                )
              })}
            </div>

            {answered ? null : (
              <div className={row}>
                {!connected && <span className={css({ fontSize: 'sm' })}>Pick with <Key>1</Key> to <Key>{CHOICE_KEYS[Math.min(prompt.options.length, CHOICE_KEYS.length) - 1]}</Key></span>}
                <Button onClick={nextPosition}>Skip</Button>
                <SkipHint />
              </div>
            )}
        </Stage>
      ) : (
        <div className={css({ display: 'grid', gap: '3', justifyItems: 'start' })}>
          <p>No position found for this seed.</p>
          <Button variant="solid" onClick={nextPosition}>New position</Button>
        </div>
      )}

      {error ? <p role="alert" className={css({ color: 'error', fontSize: 'sm' })}>{error}</p> : null}

      <SessionStrip
        stats={[
          { label: 'Attempts', value: results.length },
          { label: 'Accuracy', value: results.length ? `${Math.round((correct / results.length) * 100)}%` : DASH },
          { label: 'Mean answer', value: results.length ? `${seconds(results.reduce((sum, result) => sum + result.ms, 0) / results.length)} s` : DASH }
        ]}
        recent={results.slice(-8).map((result) => ({ success: result.success, label: `${result.success ? 'Free' : 'Not free'} in ${seconds(result.ms)} seconds`, text: seconds(result.ms) }))}
      />
    </div>
  )
}
