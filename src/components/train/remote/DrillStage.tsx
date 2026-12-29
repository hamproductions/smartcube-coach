import { useRef, type ComponentProps, type PointerEventHandler, type ReactNode, type Ref } from 'react'
import { css, cx } from 'styled-system/css'
import { CubeAway, useConnectAction } from '../../shell/CubeStatus'
import { Cube3D } from '../../solve/Cube3D'
import { BluetoothIcon, Icon, IC } from '../../ui/Icon'
import { useSwipe } from '../../ui/useSwipe'
import { connect as connectKey } from './look'
import { Clock, Line, page, small, step, type LastTime } from './parts'

type Drag = { onPointerDown: PointerEventHandler<HTMLElement>; onPointerMove: PointerEventHandler<HTMLElement>; onPointerUp: () => void; onPointerCancel: () => void; onClickCapture: (event: { stopPropagation(): void; preventDefault(): void }) => void }

/** A drill with nothing on it but the cube, the time, one line of words and the line everything else waits behind. */
export function DrillStage({ title, above, cube, cubeLabel, isPressed, onCube, drag, startedAt, last, onCloseTime, error, words, wordLines = 1, onGo, line, opener, onOpen, children }: {
  title: string
  above?: ReactNode
  cube: ComponentProps<typeof Cube3D> | undefined
  cubeLabel: string
  isPressed: boolean
  onCube: () => void
  drag: Drag
  startedAt?: number
  last?: LastTime
  onCloseTime: () => void
  error: string
  words: string
  /** Room for so many lines of words, so that nothing moves when they need it. */
  wordLines?: 1 | 2
  onGo: (to: 'next' | 'again') => void
  line: string
  opener: Ref<HTMLButtonElement>
  onOpen: () => void
  children?: ReactNode
}) {
  const { link, connect } = useConnectAction()
  const isConnected = Boolean(link.handle)
  const canClose = useRef(false)
  canClose.current = last !== undefined
  const closing = useSwipe(() => { if (canClose.current) onCloseTime() })
  return (
    <div className={page}>
      <h1 className={css({ srOnly: true })}>{title}</h1>
      <div className={css({ w: 'full', maxW: '960px', flex: '1', minH: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', px: { base: '3', md: '8' }, pt: { base: '4', md: '7' }, pb: '1' })}>
        <div className={css({ minH: { base: '72px', md: '88px' }, w: 'full', display: 'grid', placeItems: 'center', textAlign: 'center' })}>{above}</div>
        <div {...drag} className={css({ flex: '1 1 200px', w: 'full', minH: '130px', containerType: 'size', display: 'grid', placeItems: 'center', touchAction: 'none' })}>
          <button type="button" aria-label={cubeLabel} aria-pressed={isPressed} onClick={onCube} className={css({ display: 'block', w: 'min(100cqw, 100cqh)', aspectRatio: '1', maxW: '680px', borderRadius: 'card', cursor: 'pointer', _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' } })}>
            {cube && <Cube3D {...cube} />}
          </button>
        </div>
        <div className={css({ flexShrink: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3', textAlign: 'center' })}>
          <div {...closing} className={css({ position: 'relative', px: '12', touchAction: 'pan-y' })}>
            <Clock startedAt={startedAt} last={last} />
            {last && <button type="button" aria-label="Dismiss the time" onClick={onCloseTime} className={cx(step, css({ position: 'absolute', top: '0', right: '0' }))}><Icon d="M6 6l12 12M18 6L6 18" size={16} strokeWidth={2.4} /></button>}
          </div>
          {error && <p role="alert" className={css({ fontSize: 'sm', color: 'stop' })}>{error}</p>}
          <p role="status" className={cx(small, css({ maxW: '46ch', textWrap: 'balance' }), wordLines === 2 ? css({ minH: '2.8em' }) : css({ minH: '1.4em' }))}>{startedAt === undefined ? words : ''}</p>
          {!isConnected && (
            <div className={css({ display: 'flex', alignItems: 'center', gap: '2' })}>
              <button type="button" aria-label="Again" className={step} onClick={() => onGo('again')}><Icon d={IC.back} size={22} strokeWidth={2.4} /></button>
              {!link.isComingBack && <button type="button" onClick={() => void connect()} disabled={link.connecting} className={connectKey}><BluetoothIcon size={16} />{link.connecting ? 'Connecting' : 'Connect cube'}</button>}
              <button type="button" aria-label="Next" className={step} onClick={() => onGo('next')}><Icon d="M9 6l6 6-6 6" size={22} strokeWidth={2.4} /></button>
            </div>
          )}
          {!isConnected && <p className={small}><CubeAway /></p>}
        </div>
        <Line ref={opener} disabled={!cube} onClick={onOpen}>{cube ? line : 'Loading'}</Line>
      </div>
      {children}
    </div>
  )
}
