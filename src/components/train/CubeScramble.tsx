import { useEffect, useRef, useState } from 'react'
import { css } from 'styled-system/css'
import { subscribeResolvedMoves } from '../../device/CubeConnection'
import { isSolvedPattern } from '../../domain/scramble'
import { Moves } from '../ui/Moves'
import { useRoutedScramble } from './useRoutedScramble'

export type CubeScrambleState = 'scrambling' | 'scrambled' | 'solved'

export function CubeScramble({ target, onState }: { target: string; onState?: (state: CubeScrambleState) => void }) {
  const { scramble, generate, follow } = useRoutedScramble()
  const [state, setState] = useState<CubeScrambleState>('scrambling')
  const stateRef = useRef(state)
  const report = useRef(onState)
  report.current = onState

  useEffect(() => {
    stateRef.current = 'scrambling'
    setState('scrambling')
    void generate(target)
  }, [target, generate])

  useEffect(() => subscribeResolvedMoves((resolved) => {
    if (stateRef.current === 'scrambling') {
      if (follow(resolved.pattern)?.complete) {
        stateRef.current = 'scrambled'
        setState('scrambled')
        report.current?.('scrambled')
      }
      return
    }
    if (stateRef.current === 'scrambled') {
      void isSolvedPattern(resolved.pattern).then((solved) => {
        if (!solved || stateRef.current !== 'scrambled') return
        stateRef.current = 'solved'
        setState('solved')
        report.current?.('solved')
      }).catch(() => undefined)
    }
  }), [follow])

  const lost = Boolean(scramble?.offTrack) && state === 'scrambling'
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}>
      {scramble
        ? <Moves label="Scramble" moves={scramble.moves} done={scramble.done} offTrack={lost} faded={state !== 'scrambling'} align="flex-start" size={{ base: '22px', md: '34px' }} />
        : <p className={css({ fontSize: 'md' })}>Working out the turns from your cube.</p>}
      <p role="status" className={css({ fontSize: { base: 'md', md: 'lg' }, fontWeight: 'medium' })}>
        {state === 'scrambling' ? (lost ? 'Off the scramble. Undo the last turn.' : 'Turn this from where your cube is.') : state === 'scrambled' ? 'Scrambled. Your cube is ready.' : 'Solved.'}
      </p>
    </div>
  )
}
