import { useEffect, useRef, useState, type ReactNode } from 'react'
import { css, cx } from 'styled-system/css'
import { DASH } from '../../ui/Page'
import { useCubeConnection } from '../../../device/CubeConnection'
import type { CubeInputSource } from '../../../device/inputSource'
import { bluetoothSource } from '../../../device/sources'
import { supportsWebBluetooth } from '../../../device/webBluetooth'
import { Button } from '../../ui/Button'
import { BluetoothIcon } from '../../ui/Icon'
import { Cue, SkipHint } from '../../ui/CubeCue'
import { CasePicture } from '../../ui/CaseTag'
import { Moves } from '../../ui/Moves'
import { useAnyTurn, useFullTurn } from '../../../device/cubeRemote'
import { Stage, algorithm, big, clock, row, say, type StageTone } from '../Stage'
import { CasePicker, selectionLabel } from './CasePicker'
import { DEFAULT_HOLD, faceMoves, readHold, type Hold } from './frame'
import { CubeStage, LiveClock, Segmented, SessionStrip, Toggle, labelClass, numberClass, seconds, useKeys } from './parts'
import { F2L_ORDERS, ORDER_LABEL, displayCaseName, type F2lOrder } from './queue'
import { readChoice, readFlag, readIdList, writeChoice, writeFlag, writeIdList } from './remember'
import { useF2lDrill, type F2lDrill } from './useF2lDrill'

const ORDER_KEY = 'f2l-cube:order'
const FAILED_KEY = 'f2l-cube:failed-first'
const CASES_KEY = 'f2l-cube:cases'

const capital = (value: string) => value.charAt(0).toUpperCase() + value.slice(1)

function ConnectGate({ source }: { source?: CubeInputSource }) {
  const cubeLink = useCubeConnection()
  const connect = () => void cubeLink.connect(source ?? bluetoothSource({ requestInitialState: true })).catch(() => undefined)
  const failure = cubeLink.status !== 'No cube connected' && !cubeLink.connecting ? cubeLink.status : ''
  return (
    <Stage label="Connect" cube={<CubeStage setupAlg="z2" />}>
      <h2 className={big}>Connect your smart cube</h2>
      <p className={say}>The drill watches your cube to follow the setup and to know the moment the pair is solved.</p>
      <Button variant="solid" disabled={cubeLink.connecting} onClick={connect} css={{ minH: '14', px: '8', fontSize: 'md' }}>
        <BluetoothIcon size={18} /> {cubeLink.connecting ? 'Connecting' : 'Connect cube'}
      </Button>
      {failure ? <p role="status" className={css({ fontSize: 'sm', color: 'error' })}>{failure}</p> : null}
      {!source && !supportsWebBluetooth() ? <p className={css({ fontSize: 'sm', color: 'amber' })}>This browser has no Web Bluetooth. Use Chrome or Edge on desktop or Android.</p> : null}
    </Stage>
  )
}

function Verdict({ drill }: { drill: F2lDrill }) {
  const verdict = drill.verdict
  if (!verdict) return null
  return (
    <section aria-label="Verdict" aria-live="polite" className={css({ display: 'grid', gap: '3' })}>
      <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4' })}>
        <strong className={big}>Solved</strong>
        <span className={big} style={{ fontVariantNumeric: 'tabular-nums' }}>{seconds(verdict.totalMs)}</span>
      </div>
      <p className={cx(numberClass, css({ fontSize: 'md' }))}>Recognition {seconds(verdict.recognitionMs)} s, execution {seconds(verdict.executionMs)} s{verdict.wrongMoves ? `, ${verdict.wrongMoves} off the reference` : ''}</p>
      <div className={css({ display: 'grid', gap: '1' })}>
        <span className={labelClass}>{displayCaseName(verdict.record)}, reference</span>
        <span className={algorithm}>{verdict.record.algorithm}</span>
      </div>
    </section>
  )
}

export function F2lCubeDrill({ source }: { source?: CubeInputSource }) {
  const cubeLink = useCubeConnection()
  const [hold, setHold] = useState<Hold>(DEFAULT_HOLD)
  const [order, setOrder] = useState<F2lOrder>(() => readChoice(ORDER_KEY, F2L_ORDERS, 'smart'))
  const [failedFirst, setFailedFirst] = useState(() => readFlag(FAILED_KEY))
  const [selection, setSelection] = useState(() => readIdList(CASES_KEY))
  const [picking, setPicking] = useState(false)
  const [demo, setDemo] = useState(false)
  const nextButton = useRef<HTMLButtonElement>(null)
  const drill = useF2lDrill({ selection, order, failedFirst, hold })

  useEffect(() => {
    let cancelled = false
    void readHold().then((value) => { if (!cancelled) setHold(value) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (drill.phase !== 'gaveUp') return
    nextButton.current?.focus()
    setDemo(false)
    const timer = window.setTimeout(() => setDemo(true), 500)
    return () => window.clearTimeout(timer)
  }, [drill.phase, drill.record?.id])

  const replay = () => {
    setDemo(false)
    window.setTimeout(() => setDemo(true), 350)
  }

  useKeys((event) => {
    const primary = event.key === ' ' || event.key === 'Enter'
    if (!cubeLink.handle) return false
    if (drill.phase === 'idle' && primary && !drill.loading && drill.pool.length) {
      drill.start()
      return true
    }
    if (drill.phase === 'setup' && drill.verdictVisible && primary) {
      drill.dismissVerdict()
      return true
    }
    if ((drill.phase === 'recognition' || drill.phase === 'execution') && event.key.toLowerCase() === 'h' && drill.hintsLeft) {
      drill.revealHint()
      return true
    }
    if (drill.phase === 'gaveUp' && primary) {
      drill.next()
      return true
    }
    return false
  })

  const cubeOn = Boolean(cubeLink.handle)
  useAnyTurn(cubeOn && !picking && drill.phase === 'idle' && !drill.loading && drill.pool.length > 0, drill.start)
  useAnyTurn(cubeOn && drill.phase === 'gaveUp', drill.next)
  useFullTurn(cubeOn && (drill.phase === 'recognition' || drill.phase === 'execution'), drill.giveUp)
  useFullTurn(cubeOn && (drill.phase === 'setup' || drill.phase === 'ready'), drill.next, drill.phase)

  if (!cubeLink.handle) return <ConnectGate source={source} />

  const rotation = hold.rotation
  const join = (...parts: Array<string | string[]>) => parts.flat().filter(Boolean).join(' ')
  const caseAlg = join(rotation, drill.setup)
  const cubeAlg = drill.phase === 'setup'
    ? join(rotation, drill.setup.slice(0, drill.progress), drill.stray)
    : drill.phase === 'recognition' || drill.phase === 'execution'
      ? join(caseAlg, drill.performed)
      : drill.phase === 'gaveUp'
        ? (demo && drill.record ? join(caseAlg, faceMoves(drill.record.algorithm)) : caseAlg)
        : rotation
  const holdText = `${capital(hold.top)} on top, ${hold.front} in front`
  const solved = drill.session.filter((result) => result.outcome === 'success')
  const mean = (values: Array<number | undefined>) => {
    const known = values.filter((value): value is number => value !== undefined)
    return known.length ? `${seconds(known.reduce((sum, value) => sum + value, 0) / known.length)} s` : DASH
  }

  const changeOrder = (value: F2lOrder) => {
    writeChoice(ORDER_KEY, value)
    setOrder(value)
  }
  const changeFailed = (value: boolean) => {
    writeFlag(FAILED_KEY, value)
    setFailedFirst(value)
  }
  const closePicker = (value: string[] | 'all') => {
    writeIdList(CASES_KEY, value)
    setSelection(value)
    setPicking(false)
  }

  const caption = drill.phase === 'setup' ? holdText
    : drill.phase === 'gaveUp' ? (demo ? 'Playing the reference algorithm' : 'The case')
      : drill.phase === 'recognition' || drill.phase === 'execution' ? 'Your turns, live'
        : drill.phase === 'ready' ? 'The goal: first two layers solved'
          : holdText

  const live = drill.phase === 'recognition' || drill.phase === 'execution'
  const tone: StageTone = live ? 'turn' : drill.phase === 'gaveUp' ? 'wrong' : drill.phase === 'setup' && drill.verdictVisible ? 'right' : 'calm'
  let focus: ReactNode
  if (drill.phase === 'idle') {
    focus = (
      <>
        <p className={say}>Hold the cube {holdText.toLowerCase()}. You get the turns to each case from wherever your cube is, then you solve the pair and the cube checks it.</p>
        <Button variant="solid" disabled={drill.loading || !drill.pool.length} onClick={drill.start} className={css({ minH: '16', px: '8', fontSize: 'lg' })}>
          Start drill <Cue hotkey="Space" />
        </Button>
        <div className={row}>
          <Button onClick={() => setPicking(true)} disabled={drill.loading || !drill.records.length} aria-haspopup="dialog" css={{ minH: 'touch', fontVariantNumeric: 'tabular-nums' }}>
            {drill.loading ? 'Loading cases' : selectionLabel(selection, drill.records)}
          </Button>
          <Segmented label="Order" options={F2L_ORDERS} value={order} onChange={changeOrder} labels={ORDER_LABEL} />
          <Toggle pressed={failedFirst} onChange={changeFailed}>Failed first</Toggle>
        </div>
        {drill.error ? <p role="alert" className={css({ fontSize: 'sm', color: 'error' })}>{drill.error}</p> : null}
        {!drill.loading && drill.records.length && !drill.pool.length ? <p className={css({ fontSize: 'sm', color: 'amber' })}>No cases selected.</p> : null}
      </>
    )
  } else if (drill.phase === 'ready') {
    focus = (
      <>
        <h2 className={big}>Solve the first two layers</h2>
        <p className={say}>The setup appears as soon as your cube has the cross and all four pairs solved. The last layer can stay as it is.</p>
        <div className={row}>
          <Button onClick={drill.resetTracking}>My cube is solved</Button>
          <Button variant="ghost" onClick={drill.next}>Skip case</Button>
          <Button variant="ghost" onClick={drill.stop}>End session</Button>
        </div>
        <p className={css({ fontSize: 'sm', color: 'inkVariant' })}>Use My cube is solved only when the screen and the cube in your hands disagree.</p>
      </>
    )
  } else if (drill.phase === 'setup') {
    focus = drill.verdictVisible ? (
      <>
        <Verdict drill={drill} />
        <div className={css({ display: 'grid', gap: '2' })}>
          <span className={css({ fontSize: 'md', fontWeight: 'semibold' })}>Next setup. Start turning.</span>
          <CasePicture record={drill.record} size={96} label="The next case to set up" />
          <Moves label="Setup moves" moves={drill.setup} done={drill.progress} align="flex-start" size={{ base: '22px', md: '30px' }} />
        </div>
      </>
    ) : (
      <>
        <div className={css({ display: 'grid', gap: '1' })}>
          <span className={css({ fontSize: 'md', color: 'inkVariant' })}>Set up the case <span className={numberClass}>{drill.progress}/{drill.setup.length}</span></span>
          <h2 className={css({ fontSize: 'xl', fontWeight: 'bold' })}>{drill.record ? displayCaseName(drill.record) : ''}</h2>
          <CasePicture record={drill.record} size={128} label="The case to set up" />
        </div>
        <Moves label="Setup moves" moves={drill.setup} done={drill.progress} offTrack={Boolean(drill.offTrack)} align="flex-start" size={{ base: '28px', md: '44px' }} />
        {drill.offTrack ? (
          <p role="status" className={css({ fontSize: { base: 'md', md: 'lg' }, fontWeight: 'medium' })}>Off the setup. Undo with <strong className={numberClass}>{drill.offTrack}</strong></p>
        ) : (
          <p className={cx(say, css({ color: 'inkVariant' }))}>Turned from where your cube is. When it matches, the clock waits for your first turn.</p>
        )}
        <div className={row}>
          <Button onClick={drill.next}>Skip case</Button>
          <Button variant="ghost" onClick={drill.stop}>End session</Button>
        </div>
        <SkipHint />
      </>
    )
  } else if (live) {
    focus = (
      <>
        <div className={css({ display: 'grid', gap: '1' })}>
          <h2 className={big}>Solve the pair</h2>
          <span className={css({ fontSize: 'md' })}>{drill.record ? displayCaseName(drill.record) : ''}</span>
        </div>
        {drill.phase === 'execution' ? <LiveClock since={drill.executionStartedAt} className={clock} /> : <span className={clock}>0.00</span>}
        {drill.recognitionMs !== undefined
          ? <span className={cx(numberClass, css({ fontSize: 'md' }))}>Looked for {seconds(drill.recognitionMs)} s</span>
          : <span className={say}>Look, then turn. The clock starts on your first turn. U turns before it count as looking.</span>}
        {drill.hint ? <span className={algorithm} aria-label="Hint">{drill.hint}</span> : null}
        <div className={row}>
          <Button disabled={!drill.hintsLeft} onClick={drill.revealHint}>{drill.hint ? 'Next move' : 'Hint'}</Button>
          <Button onClick={drill.giveUp}>Give up</Button>
        </div>
        <SkipHint />
      </>
    )
  } else {
    focus = (
      <>
        <section aria-label="Verdict" aria-live="polite" className={css({ display: 'grid', gap: '3' })}>
          <strong className={big}>Gave up</strong>
          <div className={css({ display: 'grid', gap: '1' })}>
            <span className={labelClass}>{drill.record ? displayCaseName(drill.record) : ''}, reference</span>
            <span className={algorithm}>{drill.record?.algorithm}</span>
          </div>
        </section>
        <div className={row}>
          <Button ref={nextButton} variant="solid" onClick={drill.next}>Next case <Cue hotkey="Space" /></Button>
          <Button onClick={drill.retry}>Try again</Button>
          <Button onClick={replay}>Replay</Button>
          <Button onClick={drill.stop}>End session</Button>
        </div>
      </>
    )
  }

  return (
    <div className={css({ display: 'grid', gap: '6' })}>
      <Stage label="Drill" tone={tone} cube={<CubeStage setupAlg={cubeAlg} caption={caption} />}>{focus}</Stage>
      {drill.phase !== 'idle' || drill.session.length ? (
        <SessionStrip
          stats={[
            { label: 'Solved', value: solved.length },
            { label: 'Gave up', value: drill.session.length - solved.length },
            { label: 'Mean recognition', value: mean(solved.map((result) => result.recognitionMs)) },
            { label: 'Mean execution', value: mean(solved.map((result) => result.executionMs)) }
          ]}
          recent={drill.session.slice(-8).map((result) => ({
            success: result.outcome === 'success',
            label: `${displayCaseName(result.record)}: ${result.outcome === 'success' ? `${seconds(result.totalMs)} seconds` : 'gave up'}`,
            text: result.outcome === 'success' ? seconds(result.totalMs) : 'DNF'
          }))}
        />
      ) : null}
      {picking ? <CasePicker records={drill.records} selection={selection} onClose={closePicker} /> : null}
    </div>
  )
}
