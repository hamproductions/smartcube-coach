import { css, cx } from 'styled-system/css'
import type { AlgorithmRecord } from '../../domain/models'
import { caseInWords, caseTitle, hasOwnName } from '../../domain/caseTitle'
import { CasePreview } from './CasePreview'

/** The picture of a case. Say `silent` when its own name is written next to it. */
export function CasePicture({ record, size = 72, silent, label }: { record: AlgorithmRecord | undefined; size?: number; silent?: boolean; label?: string }) {
  if (!record) return <span className={css({ flexShrink: '0', display: 'block' })} style={{ width: size, height: size }} />
  return (
    <span aria-hidden={silent || undefined} className={css({ flexShrink: '0', display: 'block' })}>
      <CasePreview setup={record.setup} set={record.set} slot={record.orientations[0]} size={size} label={label ?? caseInWords(record)} />
    </span>
  )
}

/** How a case is named anywhere on screen: its picture, and its name when it has one. */
export function CaseTag({ record, size = 44, className }: { record: AlgorithmRecord; size?: number; className?: string }) {
  const title = caseTitle(record.name)
  return (
    <span className={cx(css({ display: 'inline-flex', alignItems: 'center', gap: '2.5', minW: '0', verticalAlign: 'middle' }), className)}>
      <CasePicture record={record} size={size} silent={Boolean(title) && hasOwnName(record.name)} />
      {title && <span>{title}</span>}
    </span>
  )
}
