import { GUIDES } from '../../knowledge/guides'
import type { Guide, GuideTopic } from '../../knowledge/types'
import { WORDS } from '../../knowledge/words'

export { GUIDES, WORDS }

/** In the order a solve goes, then what is around it. The face is a sign made of nine stickers. */
export const TOPICS: Array<{ id: GuideTopic; title: string; face: string }> = [
  { id: 'cross', title: 'Cross', face: '.w.www.w.' },
  { id: 'f2l', title: 'F2L', face: '...gggggg' },
  { id: 'look-ahead', title: 'Look-ahead', face: '..w..g...' },
  { id: 'last-layer', title: 'Last layer', face: '.y.yyy.yy' },
  { id: 'turning', title: 'Turning', face: 'b.b.b.b.b' },
  { id: 'practice', title: 'Practice', face: 'g..g..g..' },
  { id: 'smart-cube', title: 'Smart cube', face: 'ooo.o.ooo' }
]

export const topicOf = (guide: Guide) => TOPICS.find((topic) => topic.id === guide.topic)!
export const guidesIn = (topic: GuideTopic) => GUIDES.filter((guide) => guide.topic === topic)
export const guideById = (id: string | undefined) => GUIDES.find((guide) => guide.id === id)
export const wordById = (id: string | undefined) => WORDS.find((word) => word.id === id)

/** The next guide in the topic, then the first of the topic after it. */
export function guideAfter(guide: Guide): Guide | undefined {
  const inOrder = TOPICS.flatMap((topic) => guidesIn(topic.id))
  return inOrder[inOrder.indexOf(guide) + 1]
}
