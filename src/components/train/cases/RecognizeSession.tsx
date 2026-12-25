import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { css, cx } from 'styled-system/css'
import type { AlgorithmRecord, TrainerAttempt } from '../../../domain/models'
import { chooseTrainingCase, deriveTwoSidedRecognitionView, updateMastery, type TwoSidedRecognitionView } from '../../../domain/training'
import { HEX, defaultScheme, schemeFor, type ColorScheme } from '../../ui/LastLayerDiagram'
import { readPreferences } from '../../../storage/preferences'
import { recognitionAttempt } from './attempts'
import { CaseStage } from './CaseStage'
import { seconds, useKeys, useNow, usePuzzle } from './hooks'
import { SessionStrip, type SessionResult } from './SessionStrip'
import { Action, focusRing, Key, mono } from './ui'
import { useAnyTurn, useCubeOn } from '../../../device/cubeRemote'
import { caseInWords, caseTitle } from '../../../domain/caseTitle'
import { CaseTag } from '../../ui/CaseTag'
import { SideKey } from '../../ui/CubeCue'
import { useChoiceSides } from '../lookahead/Choices'
import { Stage, algorithm, big, clock, say } from '../Stage'

const CHOICE_SIDES = ['U', 'R', 'F', 'L'] as const

type Round = { record: AlgorithmRecord; round: number; startedAt: number; choices: AlgorithmRecord[]; answer?: AlgorithmRecord; endedAt?: number }

function shuffle<T>(values: T[]) {
  const copy = [...values]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[swap]] = [copy[swap], copy[index]]
  }
  return copy
}

function choicesFor(record: AlgorithmRecord, available: AlgorithmRecord[]) {
  const others = shuffle(available.filter((entry) => entry.id !== record.id && entry.name !== record.name)).slice(0, 3)
  return shuffle([record, ...others])
}

function useScheme() {
  const [scheme, setScheme] = useState<ColorScheme>(defaultScheme)
  useEffect(() => {
    void readPreferences().then((prefs) => setScheme(schemeFor(prefs.diagramTopColor, prefs.diagramFrontColor) ?? defaultScheme)).catch(() => undefined)
  }, [])
  return scheme
}

function StickerRow({ label, faces, scheme }: { label: string; faces: string[]; scheme: ColorScheme }) {
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '2', alignItems: 'center' })}>
      <span className={css({ fontSize: 'md', fontWeight: 'semibold' })}>{label}</span>
      <div role="group" aria-label={`${label} stickers`} className={css({ display: 'flex', gap: '5px', p: '6px', bg: 'body', borderRadius: 'card' })}>
        {faces.map((face, index) => {
          const colour = scheme[face as keyof ColorScheme] ?? 'white'
          return <span key={index} role="img" aria-label={colour} className={css({ w: { base: '12', md: '16' }, h: { base: '12', md: '16' }, borderRadius: 'sticker' })} style={{ background: HEX[colour] }} />
        })}
      </div>
    </div>
  )
}

export function RecognizeSession({ pool, available, attempts, rotation, onRecord, onEnd }: {
  pool: AlgorithmRecord[]
  available: AlgorithmRecord[]
  attempts: TrainerAttempt[]
  rotation: string
  onRecord: (attempt: TrainerAttempt, updated: AlgorithmRecord) => Promise<void>
  onEnd: () => void
}) {
  const scheme = useScheme()
  const puzzle = usePuzzle()
  const [round, setRound] = useState<Round>()
  const [view, setView] = useState<TwoSidedRecognitionView>()
  const [viewError, setViewError] = useState('')
  const [results, setResults] = useState<SessionResult[]>([])
  const [saveError, setSaveError] = useState('')
  const latest = useRef({ pool, available, attempts, onRecord })
  latest.current = { pool, available, attempts, onRecord }
  const now = useNow(Boolean(round && !round.answer))

  const next = useCallback(() => {
    const record = chooseTrainingCase(latest.current.pool, latest.current.attempts)
    if (!record) return
    setRound((current) => ({ record, round: (current?.round ?? 0) + 1, startedAt: performance.now(), choices: choicesFor(record, latest.current.available) }))
  }, [])

  useEffect(() => { next() }, [next])

  useEffect(() => {
    if (!round) return
    let cancelled = false
    setView(undefined)
    setViewError('')
    void deriveTwoSidedRecognitionView(round.record.setup)
      .then((derived) => { if (!cancelled) setView(derived) })
      .catch(() => { if (!cancelled) setViewError('The side stickers could not be worked out for this case. Press Space to skip it.') })
    return () => { cancelled = true }
  }, [round?.record.id, round?.round])

  const answer = (choice: AlgorithmRecord, input: 'keyboard' | 'smart-cube' = 'keyboard') => {
    if (!round || round.answer) return
    const endedAt = performance.now()
    const attempt = { ...recognitionAttempt(round.record, choice.name, round.startedAt, endedAt), input }
    setRound({ ...round, answer: choice, endedAt })
    setResults((current) => [...current, { id: attempt.id, success: attempt.outcome === 'success', totalMs: attempt.totalMs }])
    latest.current.onRecord(attempt, updateMastery(round.record, attempt.outcome === 'success', attempt.totalMs)).catch(() => setSaveError('This answer could not be saved. Local storage is unavailable.'))
  }

  useKeys((key) => {
    if (!round) return
    if (round.answer || viewError) {
      if (key === 'Space' || key === 'Enter') { next(); return true }
      return
    }
    const index = Number(key) - 1
    if (Number.isInteger(index) && index >= 0 && index < round.choices.length) { answer(round.choices[index]); return true }
  })

  const choices = useMemo(() => round?.choices ?? [], [round])
  const choiceIds = useMemo(() => choices.map((choice) => choice.id), [choices])
  const cube = useCubeOn()
  const keys = useChoiceSides(choiceIds, CHOICE_SIDES, cube && Boolean(round && !round.answer && view), (id) => answer(choices.find((choice) => choice.id === id)!, 'smart-cube'))
  useAnyTurn(cube && Boolean(round?.answer || viewError), next)

  if (!round) return <p className={css({ color: 'inkVariant' })}>No case to recognise. Go back and widen the selection.</p>

  const correct = round.answer?.id === round.record.id
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '4', flex: '1' })}>
      <SessionStrip results={results}>
        <Action compact onClick={onEnd}>End session</Action>
      </SessionStrip>
      {saveError && <p role="alert" className={css({ color: 'error', fontSize: 'sm' })}>{saveError}</p>}
      <Stage
        label="Case"
        tone={round.answer ? (correct ? 'right' : 'wrong') : 'turn'}
        cube={round.answer ? <CaseStage record={round.record} puzzle={puzzle} rotation={rotation} moves={[]} /> : view ? (
          <div className={css({ display: 'flex', flexWrap: 'wrap', gap: { base: '4', md: '6' }, justifyContent: 'center' })}>
            <StickerRow label="Front" faces={view.front} scheme={scheme} />
            <StickerRow label="Right" faces={view.right} scheme={scheme} />
          </div>
        ) : <p className={say}>{viewError || 'Working out the side stickers'}</p>}
      >
        {round.answer ? (
          <>
            <p aria-label="Verdict" className={big}>{correct ? 'Correct' : 'Wrong'}</p>
            <p className={cx(say, css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: '4', rowGap: '2' }))}>
              <strong>{correct ? '' : 'It was '}{caseTitle(round.record.name) || 'the case shown'}</strong>
              {correct && <span className={mono}>{seconds((round.endedAt ?? 0) - round.startedAt)}</span>}
            </p>
            {!correct && <p className={cx(say, css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '3' }))}>You picked <CaseTag record={round.answer} size={64} /></p>}
            <p className={algorithm}>{round.record.algorithm}</p>
            <Action primary turn hotkey="Space" onClick={next}>Next case</Action>
          </>
        ) : (
          <>
            <h2 className={big}>Which case is this?</h2>
            <p className={say}>{keys ? 'Turn the side shown next to your answer.' : 'Only the front and right stickers of the last layer, as you see them before turning.'}</p>
            <div className={css({ display: 'grid', gap: '2.5', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', w: 'full', maxW: '34rem' })}>
              {choices.map((choice, index) => (
                <button
                  key={choice.id}
                  type="button"
                  disabled={!view}
                  onClick={() => answer(choice)}
                  className={cx(css({
                    display: 'flex', alignItems: 'center', gap: '3', minH: '64px', px: '4', borderRadius: 'sticker', textAlign: 'left',
                    bg: 'container', borderWidth: '2px', borderColor: 'transparent', color: 'ink', fontSize: 'md', fontWeight: 'semibold', cursor: 'pointer',
                    _hover: { borderColor: 'ink' }, _disabled: { opacity: '0.4', cursor: 'not-allowed' }
                  }), focusRing)}
                >
                  {keys ? <SideKey side={keys[index]} size={30} /> : <Key>{index + 1}</Key>}{caseInWords(choice)}
                </button>
              ))}
            </div>
            <p className={clock} style={{ fontSize: 'clamp(40px, 5vw, 64px)' }}>{seconds(now - round.startedAt)}</p>
            {viewError && <Action primary turn hotkey="Space" onClick={next}>Skip case</Action>}
          </>
        )}
      </Stage>
    </div>
  )
}
