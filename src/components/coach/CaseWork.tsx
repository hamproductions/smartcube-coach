import { useEffect, useMemo, useState } from 'react'
import { css } from 'styled-system/css'
import type { Block, CoachData } from '../../coaching/compose'
import { solutionFor } from '../../coaching/run/caseRecords'
import type { AlgorithmRecord } from '../../domain/models'
import { usePuzzle } from '../train/cases/hooks'
import { secondaryButton } from '../ui/Page'
import { CasePicture } from '../ui/CaseTag'
import { caseTitle } from './pieces'

const HINT_AFTER_MS = 5000

export function CaseWork({ block, rep, record, data, waiting }: { block: Extract<Block, { kind: 'cases' }>; rep: number; record: AlgorithmRecord; data: CoachData; waiting: boolean }) {
  const puzzle = usePuzzle()
  const [asked, setAsked] = useState<number>()
  const solution = useMemo(() => puzzle && solutionFor(puzzle, record, data.solves, data.stages), [puzzle, record, data])
  const goal = block.goals?.[record.id] ?? 'whole'
  const learning = goal === 'short' || block.caseIds.slice(0, rep).filter((id) => id === record.id).length < 2
  useEffect(() => {
    if (!waiting) return
    const timer = window.setTimeout(() => setAsked(rep), HINT_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [waiting, rep])
  if (!learning && asked !== rep) {
    return (
      <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '4', minH: '112px', fontSize: { base: 'md', md: 'lg' }, fontWeight: 'medium' })}>
        Spot this one yourself. It shows after five seconds.
        <button type="button" className={secondaryButton} onClick={() => setAsked(rep)}>Show it</button>
      </div>
    )
  }
  return (
    <div className={css({ display: 'flex', alignItems: 'center', gap: { base: '4', md: '6' }, minH: '112px', bg: 'container', color: 'ink', borderRadius: 'card', p: { base: '3', md: '4' }, pr: { base: '4', md: '7' }, maxW: 'full' })}>
      <CasePicture record={record} size={104} />
      <div className={css({ display: 'flex', flexDirection: 'column', gap: '1.5', minW: '0' })}>
        <strong className={css({ fontSize: { base: 'lg', md: 'xl' }, lineHeight: '1.1', fontWeight: 'bold' })}>{caseTitle(record)}</strong>
        {solution && <span className={css({ fontSize: 'sm', color: 'inkVariant' })}>{goal === 'pace' ? 'Quicker than your usual' : solution.own ? 'Your quickest way, in one piece' : 'Do it exactly this way'}</span>}
        {solution && <span className={css({ fontSize: { base: 'md', md: '22px' }, fontWeight: 'semibold', lineHeight: '1.35', wordSpacing: '0.18em' })}>{solution.moves}</span>}
      </div>
    </div>
  )
}
