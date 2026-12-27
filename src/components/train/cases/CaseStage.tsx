import { css } from 'styled-system/css'
import type { AlgorithmRecord } from '../../../domain/models'
import { Cube3D, type Lean } from '../../solve/Cube3D'
import { artStyleFor, isSlotStyle } from '../../../domain/caseArt'
import { CasePreview } from '../../ui/CasePreview'
import type { KPuzzle } from 'cubing/kpuzzle'
import { caseDisplay } from './caseState'
import { useWide } from './hooks'
import { cubeBox } from '../Stage'

export function CaseStage({ record, puzzle, rotation, moves, replay, hideDiagram, lean }: { record: AlgorithmRecord; puzzle: KPuzzle | undefined; rotation: string; moves: string[]; replay?: boolean; hideDiagram?: boolean; lean?: Lean }) {
  const display = caseDisplay(puzzle, record)
  const setupAlg = [rotation, ...display.setup, ...(replay ? display.replay : moves)].filter(Boolean).join(' ')
  const wide = useWide()
  const style = artStyleFor(record.set)
  const showDiagram = !hideDiagram && style !== undefined && !isSlotStyle(style)
  return (
    <div className={css({ display: 'flex', flexDirection: { base: 'row', lg: 'column' }, alignItems: 'center', justifyContent: 'center', gap: '4' })}>
      <div aria-label="Case on the cube" role="img" className={cubeBox}><Cube3D setupAlg={setupAlg} lean={lean} /></div>
      {showDiagram && <div aria-label="Case diagram" role="img"><CasePreview setup={record.setup} set={record.set} size={wide ? 132 : 84} /></div>}
    </div>
  )
}
