import { useEffect, useState } from 'react'
import { css } from 'styled-system/css'
import type { AlgorithmRecord } from '../../../domain/models'
import type { Arrow } from '../../../sheets/algorithmArrows'
import { loadAlgorithmSheet, type AlgorithmSheetId } from '../../../sheets/algorithmGroups'
import type { ColorScheme } from '../../ui/LastLayerDiagram'
import { SheetPicture } from './SheetPicture'

const wall = css.raw({ display: 'grid', gap: '1.5', '& svg': { w: 'full', h: 'auto' } })
const across = {
  oll: css.raw({ gridTemplateColumns: { base: 'repeat(10, minmax(0, 1fr))', sm: 'repeat(15, minmax(0, 1fr))' } }),
  pll: css.raw({ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' })
}
const strip = css.raw({ display: 'flex', flexWrap: 'wrap', gap: '1.5', maxH: '44px', overflow: 'hidden' })

/** The sheet itself, small: every case of the two big ones, one of each group for the others. */
export function SheetPreview({ id, scheme }: { id: AlgorithmSheetId; scheme: ColorScheme }) {
  const [shown, setShown] = useState<{ records: AlgorithmRecord[]; arrows: Map<string, Arrow[]> }>()
  const whole = id === 'oll' || id === 'pll'

  useEffect(() => {
    let cancelled = false
    void loadAlgorithmSheet(id)
      .then(({ groups, arrows }) => { if (!cancelled) setShown({ records: whole ? groups.flatMap((group) => group.records) : groups.map((group) => group.records[0]), arrows }) })
      .catch(() => undefined)
    return () => { cancelled = true }
  }, [id, whole])

  return (
    <span aria-hidden className={css(id === 'oll' || id === 'pll' ? css.raw(wall, across[id]) : strip)}>
      {shown?.records.map((record) => <SheetPicture key={record.id} record={record} scheme={scheme} arrows={shown.arrows.get(record.id)} size={44} label="" />)}
    </span>
  )
}
