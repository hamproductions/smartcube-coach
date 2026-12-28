import { useEffect, useState } from 'react'
import type { AlgorithmRecord } from '../../../domain/models'
import { followed } from '../../../domain/training'
import { repositories } from '../../../storage/database'

/** The solver's own versions of the cases, for the algorithm they chose. Empty until read. */
export function useStored() {
  const [stored, setStored] = useState<AlgorithmRecord[]>()
  useEffect(() => {
    let cancelled = false
    void repositories.algorithms.all()
      .then((all) => { if (!cancelled) setStored(all.map((record) => followed(record) ?? record)) })
      .catch(() => { if (!cancelled) setStored([]) })
    return () => { cancelled = true }
  }, [])
  return stored
}
