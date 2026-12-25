import { useEffect, useState } from 'react'
import { artStyleFor } from '../../../domain/caseArt'
import { relativesOf, type Relatives } from '../../../domain/caseRelatives'
import { solvedPattern } from '../../../domain/cubedex/cubeUtils'
import type { Arrow } from '../../../sheets/algorithmArrows'
import { loadAlgorithmSheet, type AlgorithmGroup, type AlgorithmSheetId } from '../../../sheets/algorithmGroups'
import { flowFor, type Question } from './flow'

export type MapData = { groups: AlgorithmGroup[]; arrows: Map<string, Arrow[]>; relatives: Map<string, Relatives>; flow: Question }

export function useMap(sheet: AlgorithmSheetId) {
  const [data, setData] = useState<MapData>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let cancelled = false
    setData(undefined)
    void Promise.all([loadAlgorithmSheet(sheet), solvedPattern()]).then(([{ groups, arrows }, solved]) => {
      if (cancelled) return
      const records = groups.flatMap((group) => group.records)
      const pairs = sheet === 'f2l' || sheet === 'winter'
      setData({ groups, arrows, relatives: relativesOf(solved, records, artStyleFor(records[0].set) ?? 'full', pairs ? 'FR' : undefined), flow: flowFor(sheet, groups, solved) })
    }).catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true }
  }, [sheet])
  return { data, failed }
}
