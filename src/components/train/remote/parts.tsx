import { useEffect, type ReactNode, type Ref } from 'react'
import { css, cx } from 'styled-system/css'
import { suspendSolveCapture } from '../../../device/CubeConnection'
import { setCriticalActivity } from '../../../pwa/register'
import { Icon } from '../../ui/Icon'
import { Moves } from '../../ui/Moves'
import { seconds, useNow } from '../cases/hooks'

export const page = css({ flex: '1', minH: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', bg: 'body', color: 'onBody' })
export const small = css({ fontSize: 'sm', lineHeight: '1.4', color: 'onBodyDim', fontVariantNumeric: 'tabular-nums' })
export const step = css({ w: '12', h: '12', display: 'grid', placeItems: 'center', borderRadius: 'control', color: 'onBodyDim', cursor: 'pointer', _hover: { color: 'onBody' }, _disabled: { opacity: '0.35', cursor: 'not-allowed' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' } })

/** Turns made here are practice, not a solve. */
export function usePractising() {
  useEffect(() => {
    void suspendSolveCapture(true)
    setCriticalActivity(true)
    return () => {
      void suspendSolveCapture(false)
      setCriticalActivity(false)
    }
  }, [])
}

export const NoStorage = ({ reason }: { reason: string }) => <div className={page}><p role="alert" className={css({ p: '8' })}>Your saved solves could not be opened: {reason}. Close other tabs of this app and reload.</p></div>

/** What is being practised, in one line. Everything about it opens from here. */
export function Line({ ref, disabled, onClick, children }: { ref: Ref<HTMLButtonElement>; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button ref={ref} type="button" aria-haspopup="dialog" disabled={disabled} onClick={onClick} className={css({ flexShrink: '0', mt: '3', minH: '44px', px: '4', display: 'inline-flex', alignItems: 'center', gap: '2', borderRadius: 'control', color: 'onBodyDim', fontSize: 'sm', fontWeight: 'medium', whiteSpace: 'pre', fontVariantNumeric: 'tabular-nums', cursor: 'pointer', _hover: { color: 'onBody' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' } })}>
      {children}<Icon d="M6 15l6-6 6 6" size={16} strokeWidth={2.4} />
    </button>
  )
}

export type LastTime = { success: boolean; turnMs: number; /** Done, but not the way it should be. */ isPlain?: boolean }

export function Clock({ startedAt, endedAt, last, byHand = false, canStart = false, onPress }: { startedAt?: number; endedAt?: number; last?: LastTime; byHand?: boolean; canStart?: boolean; onPress?: () => void }) {
  const running = startedAt !== undefined && endedAt === undefined
  const now = useNow(running)
  const rested = endedAt !== undefined && startedAt !== undefined ? seconds(endedAt - startedAt) : last ? (last.success ? seconds(last.turnMs) : 'Missed') : '0.00'
  const text = running ? seconds(Math.max(0, now - startedAt)) : rested
  const isGood = !running && (endedAt !== undefined || last?.success)
  const look = cx(css({ fontSize: { base: '72px', md: '104px' }, lineHeight: '0.95', fontWeight: 'heavy', letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums' }), last?.isPlain && !running ? '' : isGood ? css({ color: 'go' }) : !running && last ? css({ color: 'stop' }) : '')
  if (byHand) return <button type="button" disabled={!canStart} aria-label={running ? 'Stop the clock' : 'Start the clock'} onClick={onPress} className={cx(look, css({ cursor: 'pointer', px: '6', borderRadius: 'control', _focusVisible: { outline: '3px solid', outlineColor: 'onBody' } }))}>{text}</button>
  return <p aria-label="Timer" className={look}>{text}</p>
}

/** Further away than this, starting the case again is quicker than going back. */
const LONGEST_WAY_BACK = 5

export function Algorithm({ steps, done, back }: { steps: string[]; done: number; back: string[] }) {
  if (back.length > LONGEST_WAY_BACK) return <p role="status" className={css({ fontSize: 'md', fontWeight: 'semibold' })}>That is not the algorithm. Start again.</p>
  if (back.length > 0) return <p role="status" className={css({ fontSize: '22px', fontWeight: 'bold', wordSpacing: '0.15em' })}><span className={css({ fontSize: 'sm', fontWeight: 'medium', color: 'onBodyDim', mr: '2', wordSpacing: 'normal' })}>Undo with</span>{back.join(' ')}</p>
  return <Moves label="Algorithm" moves={steps} done={done} size={{ base: '20px', md: '30px' }} />
}
