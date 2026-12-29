import type { CoachData } from '../../../coaching/compose'
import { findLeaks, reasonOf, type Leak, type LeakKind } from '../../../coaching/leaks'
import { readRoad, type Lever } from '../../../coaching/road'
import type { Guide, GuideTopic } from '../../../knowledge/types'

export type Lead = { guide: Guide; why?: string; caseId?: string }

type Aim = { topic: GuideTopic; id: string }

/** Which guide answers which finding. Another guide of the topic stands in if that one is gone. */
const FOR_LEVER: Record<Lever, Aim> = {
  pauses: { topic: 'look-ahead', id: 'stop-less' },
  turns: { topic: 'f2l', id: 'order-of-pairs' },
  pace: { topic: 'turning', id: 'chunks' }
}
const FOR_LEAK: Record<LeakKind, Aim> = {
  see: { topic: 'last-layer', id: 'pll-from-two-sides' },
  stops: { topic: 'practice', id: 'practise-one-case' },
  slow: { topic: 'turning', id: 'chunks' },
  long: { topic: 'f2l', id: 'stuck-edge' }
}
const SEE_OLL: Aim = { topic: 'last-layer', id: 'see-oll-early' }
const FIRST: Aim = { topic: 'cross', id: 'plan-the-cross' }

const GAIN: Record<Lever, string> = {
  pauses: 'shorter pauses than from fewer turns or faster hands',
  turns: 'using fewer turns than from shorter stops or faster hands',
  pace: 'turning faster than from shorter stops or fewer turns'
}

export const AIMS = [FIRST, SEE_OLL, ...Object.values(FOR_LEVER), ...Object.values(FOR_LEAK)]

const pick = (guides: Guide[], aim: Aim) => guides.find((guide) => guide.id === aim.id) ?? guides.find((guide) => guide.topic === aim.topic)

const aboutCase = (leak: Leak) => `Of all your ${leak.set === 'F2L' ? 'pairs' : 'last layer cases'} this one costs you the most: ${reasonOf(leak, 'it')}.`

/** The one guide to read first. It speaks about the reader only when their own solves say so. */
export function pickLead(guides: Guide[], data: CoachData | undefined): Lead | undefined {
  const road = data && readRoad(data.solves)
  if (road?.lever) {
    const guide = pick(guides, FOR_LEVER[road.lever])
    if (guide) return { guide, why: `Going by your last ${road.form.solves} solves, you have more to gain from ${GAIN[road.lever]}.` }
  }
  const leak = data && findLeaks(data.solves, data.stages)[0]
  const forLeak = leak && pick(guides, leak.kind === 'see' && leak.set === 'OLL' ? SEE_OLL : FOR_LEAK[leak.kind])
  if (leak && forLeak) return { guide: forLeak, why: aboutCase(leak), caseId: leak.caseId }
  const guide = pick(guides, FIRST) ?? guides[0]
  return guide && { guide }
}
