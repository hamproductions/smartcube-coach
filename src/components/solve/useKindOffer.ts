import { useCallback, useEffect, useMemo, useState } from 'react'
import { setCurrentKind } from '../../device/currentKind'
import type { SolveRecord } from '../../domain/models'
import { SITTING_GAP_MS, offerForHistory, offerNow, type KindOffer, type SolveKind } from '../../domain/solveKind'
import { repositories } from '../../storage/database'
import { keepAsTheyAre, readKept } from '../../storage/keptAsNormal'
import { moveSolves } from '../../storage/moveSolves'

export type Asked = { offer: KindOffer; problem?: string; accept(): void; decline(): void }

function useAnswer(offer: KindOffer | undefined, setRefused: (refused: Set<string>) => void, fresh: (solves: SolveRecord[], offer: KindOffer) => KindOffer | undefined, follow: boolean): Asked | undefined {
  const [problem, setProblem] = useState<string>()
  if (!offer) return undefined
  const run = (work: () => Promise<void>) => { setProblem(undefined); void work().catch(() => setProblem('Not all of it could be saved. Please try again.')) }
  return {
    offer, problem,
    // Solves may have been added since the question came up, so it is read once more.
    accept: () => run(async () => {
      const now = fresh(await repositories.solves.all(), offer)
      const { ids, to, upTo } = now?.to === offer.to ? now : offer
      await moveSolves(ids, to)
      if (follow && Date.now() - upTo < SITTING_GAP_MS) setCurrentKind(to)
    }),
    decline: () => run(async () => setRefused(await keepAsTheyAre(offer.ids)))
  }
}

/** Read again with every change of the solves, because another page or device may have answered. */
function useRefused(solves: SolveRecord[]) {
  const [refused, setRefused] = useState<Set<string>>()
  useEffect(() => { void readKept().then(setRefused, () => setRefused((known) => known ?? new Set())) }, [solves])
  return [refused, setRefused] as const
}

export function useOfferNow(solves: SolveRecord[], kind: SolveKind) {
  const [refused, setRefused] = useRefused(solves)
  const offer = useMemo(() => refused && offerNow(solves, kind, Date.now(), refused), [solves, kind, refused])
  const fresh = useCallback((all: SolveRecord[], asked: KindOffer) => offerNow(all, kind, all.reduce((latest, solve) => Math.max(latest, solve.endedAt), asked.upTo) + 1, refused), [kind, refused])
  return useAnswer(offer, setRefused, fresh, true)
}

export function useOfferForHistory(solves: SolveRecord[]) {
  const [refused, setRefused] = useRefused(solves)
  const offer = useMemo(() => refused && offerForHistory(solves, refused), [solves, refused])
  const fresh = useCallback((all: SolveRecord[]) => offerForHistory(all, refused), [refused])
  return useAnswer(offer, setRefused, fresh, false)
}
