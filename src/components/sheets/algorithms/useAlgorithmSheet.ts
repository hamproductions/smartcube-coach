import { useEffect, useMemo, useState } from 'react'
import type { Slot } from '../../../domain/caseArt'
import type { AlgorithmRecord } from '../../../domain/models'
import { useYours } from '../../../coaching/useYours'
import { loadAlgorithmSheet, type AlgorithmSheetData, type AlgorithmSheetId } from '../../../sheets/algorithmGroups'
import { sameTurns, withoutLastHold } from '../../../sheets/algorithmTurns'
import { repositories } from '../../../storage/database'
import { cubedexRecords } from '../../train/cases/catalogue'
import { launchDrill } from '../../train/launch'

const NONE: AlgorithmRecord[] = []

/** A half turn made in two goes reads as one. */
const doubled = (alg: string) => alg.replace(/(^| )([A-Za-z])('?) \2\3(?= |$)/g, '$1$22')

export type SheetEntry = { record: AlgorithmRecord; book: string; own?: string; reason?: string }

export function useAlgorithmSheet(sheet: AlgorithmSheetId, slot: Slot) {
  const [data, setData] = useState<AlgorithmSheetData>()
  const [settled, setSettled] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    const show = (stored?: AlgorithmRecord[]) => loadAlgorithmSheet(sheet, slot, stored).then((loaded) => { if (!cancelled) setData(loaded) })
    setSettled(false)
    void show()
      .then(() => repositories.algorithms.all().catch(() => NONE))
      .then((stored) => (cancelled || !stored.length ? undefined : show(stored)))
      .then(() => { if (!cancelled) setSettled(true) })
      .then(() => (cancelled || sheet !== 'winter' ? undefined : storeWinter().catch(() => undefined)))
      .catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true }
  }, [sheet, slot])

  const records = useMemo(() => data?.groups.flatMap((group) => group.records) ?? NONE, [data])
  const yours = useYours(settled ? records : NONE)

  const entryFor = (record: AlgorithmRecord): SheetEntry => {
    const own = yours.own(record.id)
    return {
      record, book: withoutLastHold(record.algorithm), reason: yours.reason(record.id) || undefined,
      own: own && !sameTurns(own, record.algorithm) ? doubled(own) : undefined
    }
  }

  return { groups: data?.groups, arrows: data?.arrows, records, entryFor, failed }
}

export async function drillCases(records: AlgorithmRecord[]) {
  const ids = records.map((record) => record.id)
  const [{ set }] = records
  if (set === 'F2L') return launchDrill('f2l-cube', { kind: 'f2l', ids })
  if (set === 'WVLS') await storeWinter().catch(() => undefined)
  return launchDrill('cases', { kind: 'cases', set, mode: 'Drill', ids })
}

let storing: Promise<void> | undefined

/** The trainer starts as soon as its library opens, and the winter cases are only stored once somebody picked the set. */
function storeWinter() {
  storing ??= repositories.algorithms.all().then(async (stored) => {
    const kept = new Set(stored.map((record) => record.id))
    await Promise.all(cubedexRecords('WVLS').filter((record) => !kept.has(record.id)).map((record) => repositories.algorithms.put(record)))
  }).catch((reason: unknown) => { storing = undefined; throw reason })
  return storing
}
