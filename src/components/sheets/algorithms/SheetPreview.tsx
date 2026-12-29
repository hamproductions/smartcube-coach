import { useEffect, useState } from 'react'
import { css } from 'styled-system/css'
import type { AlgorithmRecord } from '../../../domain/models'
import type { Arrow } from '../../../sheets/algorithmArrows'
import { loadAlgorithmSheet, type AlgorithmSheetId } from '../../../sheets/algorithmGroups'
import type { ColorScheme } from '../../ui/LastLayerDiagram'
import { SheetPicture } from './SheetPicture'

let before: Promise<unknown> = Promise.resolve()
/** One sheet after the other with room for a tap in between, because working out a whole sheet for its picture takes a while. */
function inTurn<T>(work: () => Promise<T>) {
  const mine = before.then(() => new Promise((resolve) => { setTimeout(resolve, 16) })).then(work)
  before = mine.catch(() => undefined)
  return mine
}

/** One case that stands for the whole sheet. */
export function SheetPreview({ id, scheme }: { id: AlgorithmSheetId; scheme: ColorScheme }) {
  const [shown, setShown] = useState<{ record: AlgorithmRecord; arrows?: Arrow[] }>()
  useEffect(() => {
    let cancelled = false
    void inTurn(() => loadAlgorithmSheet(id))
      .then(({ groups, arrows }) => { const [record] = groups[0].records; if (!cancelled) setShown({ record, arrows: arrows.get(record.id) }) })
      .catch(() => undefined)
    return () => { cancelled = true }
  }, [id])
  return <span aria-hidden className={css({ w: '64px', h: '64px', display: 'grid', placeItems: 'center' })}>{shown && <SheetPicture record={shown.record} scheme={scheme} arrows={shown.arrows} size={64} label="" />}</span>
}
