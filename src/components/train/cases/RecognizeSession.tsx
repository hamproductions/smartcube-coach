import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { css, cx } from 'styled-system/css'
import type { AlgorithmRecord, TrainerAttempt } from '../../../domain/models'
import { chooseTrainingCase, deriveTwoSidedRecognitionView, updateMastery, type TwoSidedRecognitionView } from '../../../domain/training'
import { HEX, type ColorScheme } from '../../ui/LastLayerDiagram'
import { recognitionAttempt } from './attempts'
import { CaseStage } from './CaseStage'
import { seconds, useKeys, useNow, usePuzzle } from './hooks'
import { mono } from './ui'
import { main, plain } from '../remote/look'
import { useAnyTurn, useCubeOn } from '../../../device/cubeRemote'
import { caseInWords, caseTitle } from '../../../domain/caseTitle'
import { SideKey } from '../../ui/CubeCue'
import { useChoiceSides } from '../lookahead/Choices'
import { useColourScheme } from '../../ui/useColourScheme'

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

function StickerRow({ label, faces, scheme }: { label: string; faces: string[]; scheme: ColorScheme }) {
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '2', alignItems: 'center' })}>
      <span className={css({ fontSize: 'sm', color: 'onBodyDim' })}>{label}</span>
      <div role="group" aria-label={`${label} stickers`} className={css({ display: 'flex', gap: '5px', p: '6px', bg: 'key', borderRadius: 'card' })}>
        {faces.map((face, index) => {
          const colour = scheme[face as keyof ColorScheme] ?? 'white'
          return <span key={index} role="img" aria-label={colour} className={css({ w: { base: '12', md: '16' }, h: { base: '12', md: '16' }, borderRadius: 'sticker' })} style={{ background: HEX[colour] }} />
        })}
      </div>
    </div>
  )
}

export function RecognizeSession({ pool, available, attempts, rotation, onRecord }: {
  pool: AlgorithmRecord[]
  available: AlgorithmRecord[]
  attempts: TrainerAttempt[]
  rotation: string
  onRecord: (attempt: TrainerAttempt, updated: AlgorithmRecord) => Promise<void>
}) {
  const scheme = useColourScheme()
  const puzzle = usePuzzle()
  const [round, setRound] = useState<Round>()
  const [view, setView] = useState<TwoSidedRecognitionView>()
  const [viewError, setViewError] = useState('')
  const [saveError, setSaveError] = useState('')
  const latest = useRef({ pool, available, attempts, onRecord })
  latest.current = { pool, available, attempts, onRecord }
  const now = useNow(Boolean(round && !round.answer))

  const next = useCallback(() => {
    const record = chooseTrainingCase(latest.current.pool, latest.current.attempts.filter(({ family }) => family === 'recognition'))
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
      .catch(() => { if (!cancelled) setViewError('The side stickers for this case are missing. Press Space to skip it.') })
    return () => { cancelled = true }
  }, [round?.record.id, round?.round])

  const answer = (choice: AlgorithmRecord, input: 'keyboard' | 'smart-cube' = 'keyboard') => {
    if (!round || round.answer) return
    const endedAt = performance.now()
    const attempt = { ...recognitionAttempt(round.record, choice.name, round.startedAt, endedAt), input }
    setRound({ ...round, answer: choice, endedAt })
    latest.current.onRecord(attempt, updateMastery(round.record, attempt.outcome === 'success', attempt.totalMs)).catch(() => setSaveError('This answer could not be saved. Free up some space on this device, or open the app outside private mode.'))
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

  if (!round) return null

  const correct = round.answer?.id === round.record.id
  return (
    <div aria-label="Case" role="region" className={css({ flex: '1', w: 'full', maxW: '34rem', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' })}>
      <div className={css({ flex: '1', w: 'full', minH: '200px', display: 'grid', placeItems: 'center' })}>
        {round.answer ? <div className={css({ w: 'min(38dvh, 360px)', aspectRatio: '1' })}><CaseStage record={round.record} puzzle={puzzle} rotation={rotation} moves={[]} /></div> : view ? (
          <div className={css({ display: 'flex', flexWrap: 'wrap', gap: { base: '4', md: '8' }, justifyContent: 'center' })}>
            <StickerRow label="Front" faces={view.front} scheme={scheme} />
            <StickerRow label="Right" faces={view.right} scheme={scheme} />
          </div>
        ) : viewError && <p className={css({ color: 'onBodyDim' })}>{viewError}</p>}
      </div>
      <p className={cx(mono, css({ fontSize: { base: '60px', md: '88px' }, lineHeight: '1', fontWeight: 'heavy', letterSpacing: '-0.05em' }), round.answer && css({ color: correct ? 'go' : 'stop' }))}>{seconds((round.endedAt ?? now) - round.startedAt)}</p>
      {saveError && <p role="alert" className={css({ mt: '2', color: 'stop', fontSize: 'sm' })}>{saveError}</p>}
      {round.answer ? (
        <div className={css({ mt: '4', minH: '148px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3' })}>
          <p aria-label="Result" className={css({ fontSize: 'xl', fontWeight: 'bold' })}>{correct ? caseTitle(round.record.name) || 'Right' : `It was ${caseTitle(round.record.name) || 'the case shown'}`}</p>
          <p className={css({ fontSize: 'md', color: 'onBodyDim' })}>{round.record.algorithm}</p>
          <button type="button" className={main} onClick={next}>Next</button>
        </div>
      ) : (
        <>
          <h2 className={css({ srOnly: true })}>Which case is this?</h2>
          <div className={css({ mt: '4', minH: '148px', display: 'grid', gap: '2', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', w: 'full' })}>
            {choices.map((choice, index) => (
              <button key={choice.id} type="button" disabled={!view} onClick={() => answer(choice)} className={cx(plain, css({ minH: '68px', fontSize: 'md', whiteSpace: 'normal' }))}>
                {keys && <SideKey side={keys[index]} size={30} />}{caseInWords(choice)}
              </button>
            ))}
          </div>
          {viewError && <button type="button" className={main} onClick={next}>Skip case</button>}
        </>
      )}
    </div>
  )
}
