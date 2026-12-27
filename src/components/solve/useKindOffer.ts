import { useMemo, useState } from 'react'
import { currentKind, setCurrentKind } from '../../device/currentKind'
import type { SolveRecord } from '../../domain/models'
import { offerForHistory, offerNow, type SolveKind } from '../../domain/solveKind'
import { moveSolves } from '../../storage/moveSolves'

/** A "no" counts for the solves it was asked about, so the same question never comes twice. */
function useDeclined(key: string) {
  const [upTo, setUpTo] = useState(() => { try { return Number(localStorage.getItem(key) ?? 0) } catch { return 0 } })
  return [upTo, (next: number) => {
    setUpTo(next)
    try { localStorage.setItem(key, String(next)) } catch { /* Asked again at the next visit. */ }
  }] as const
}

export function useOfferNow(solves: SolveRecord[], kind: SolveKind) {
  const [declined, decline] = useDeclined('solve.kind.no')
  const offer = useMemo(() => offerNow(solves, kind, Date.now()), [solves, kind])
  if (!offer || offer.ids.some((id) => (solves.find((solve) => solve.id === id)?.endedAt ?? 0) <= declined)) return undefined
  return { offer, decline: () => decline(offer.upTo), accept: () => { if (currentKind() !== offer.to) setCurrentKind(offer.to); void moveSolves(offer.ids, offer.to) } }
}

export function useOfferForHistory(solves: SolveRecord[]) {
  const [declined, decline] = useDeclined('solve.kind.no.history')
  const offer = useMemo(() => offerForHistory(solves, declined), [solves, declined])
  if (!offer) return undefined
  return { offer, decline: () => decline(offer.upTo), accept: () => void moveSolves(offer.ids, offer.to) }
}
