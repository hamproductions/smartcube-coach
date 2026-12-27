import { useCallback, useEffect, useMemo, useState } from 'react'
import { setCurrentKind } from '../../device/currentKind'
import type { SolveRecord } from '../../domain/models'
import { SITTING_GAP_MS, offerForHistory, offerNow, type KindOffer, type SolveKind } from '../../domain/solveKind'
import { repositories } from '../../storage/database'
import { moveSolves } from '../../storage/moveSolves'

/** Solves the solver wants to keep where they are. Solve, Stats and every synced device ask from the same list. */
export const REFUSED = 'solve.kind.no'

async function readRefused() {
  const stored = (await repositories.settings.get(REFUSED))?.value
  return new Set(Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : [])
}

export type Asked = { offer: KindOffer; problem?: string; accept(): void; decline(): void }

function useAnswer(offer: KindOffer | undefined, setRefused: (refused: Set<string>) => void, fresh: (solves: SolveRecord[], offer: KindOffer) => KindOffer | undefined, follow: boolean): Asked | undefined {
  const [problem, setProblem] = useState<string>()
  if (!offer) return undefined
  const run = (work: () => Promise<void>) => { setProblem(undefined); void work().catch(() => setProblem('That could not be saved. Your solves are where they were, please try again.')) }
  return {
    offer, problem,
    // Solves may have been added since the question came up, so it is read once more.
    accept: () => run(async () => {
      const now = fresh(await repositories.solves.all(), offer)
      const { ids, to, upTo } = now?.to === offer.to ? now : offer
      await moveSolves(ids, to)
      if (follow && Date.now() - upTo < SITTING_GAP_MS) setCurrentKind(to)
    }),
    decline: () => run(async () => {
      const refused = new Set([...await readRefused(), ...offer.ids])
      await repositories.settings.put({ key: REFUSED, value: [...refused] })
      setRefused(refused)
    })
  }
}

function useRefused() {
  const [refused, setRefused] = useState<Set<string>>()
  useEffect(() => { void readRefused().then(setRefused, () => setRefused(new Set())) }, [])
  return [refused, setRefused] as const
}

export function useOfferNow(solves: SolveRecord[], kind: SolveKind) {
  const [refused, setRefused] = useRefused()
  const offer = useMemo(() => refused && offerNow(solves, kind, Date.now(), refused), [solves, kind, refused])
  const fresh = useCallback((all: SolveRecord[], asked: KindOffer) => offerNow(all, kind, all.reduce((latest, solve) => Math.max(latest, solve.endedAt), asked.upTo) + 1, refused), [kind, refused])
  return useAnswer(offer, setRefused, fresh, true)
}

export function useOfferForHistory(solves: SolveRecord[]) {
  const [refused, setRefused] = useRefused()
  const offer = useMemo(() => refused && offerForHistory(solves, refused), [solves, refused])
  const fresh = useCallback((all: SolveRecord[]) => offerForHistory(all, refused), [refused])
  return useAnswer(offer, setRefused, fresh, false)
}
