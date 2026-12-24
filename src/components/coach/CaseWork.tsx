import { useMemo, useState } from 'react'
import { css } from 'styled-system/css'
import type { Block, CoachData } from '../../coaching/compose'
import { solutionFor } from '../../coaching/run/caseRecords'
import type { AlgorithmRecord } from '../../domain/models'
import { usePuzzle } from '../train/cases/hooks'
import { secondaryButton } from '../ui/Page'
import { CasePicture, caseTitle } from './pieces'

export function CaseWork({ block, rep, record, data }: { block: Extract<Block, { kind: 'cases' }>; rep: number; record: AlgorithmRecord; data: CoachData }) {
  const puzzle = usePuzzle()
  const [asked, setAsked] = useState<number>()
  const solution = useMemo(() => puzzle && solutionFor(puzzle, record, data.solves, data.stages), [puzzle, record, data])
  const learning = block.caseIds.slice(0, rep).filter((id) => id === record.id).length < 2
  if (!learning && asked !== rep) {
    return (
      <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '4', minH: '96px', color: 'inkVariant' })}>
        One of yours. Spot it yourself.
        <button type="button" className={secondaryButton} onClick={() => setAsked(rep)}>Show it</button>
      </div>
    )
  }
  return (
    <div className={css({ display: 'flex', alignItems: 'center', gap: '5', minH: '96px' })}>
      <CasePicture record={record} size={96} />
      <div className={css({ display: 'flex', flexDirection: 'column', gap: '1.5', minW: '0' })}>
        <strong className={css({ fontSize: 'lg', fontWeight: 'semibold' })}>{caseTitle(record)}</strong>
        {solution && <span className={css({ fontSize: 'xs', color: 'inkVariant' })}>{solution.own ? 'Your quickest way' : 'Do it this way'}</span>}
        {solution && <span className={css({ fontFamily: 'mono', fontSize: { base: 'sm', md: 'md' }, lineHeight: '1.5' })}>{solution.moves}</span>}
      </div>
    </div>
  )
}
