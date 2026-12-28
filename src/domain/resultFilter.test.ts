import { describe, expect, it } from 'vitest'
import { NO_FILTER, inOrder, inWords, narrow, type Filtered, type ResultFilter } from './resultFilter'

const at = (text: string) => new Date(text).getTime()
const NOW = at('2026-12-30T12:00:00')
const entries: Array<Filtered & { id: string }> = [
  { id: 'a', at: at('2026-12-30T09:00:00'), ms: 14_990, isMissed: false, kind: 'default' },
  { id: 'b', at: at('2026-12-28T00:00:00'), ms: 15_000, isMissed: false, kind: 'one-handed' },
  { id: 'c', at: at('2026-12-27T23:59:59'), ms: 9_000, isMissed: true, kind: 'default' },
  { id: 'd', at: at('2026-11-30T10:00:00'), ms: 21_000, isMissed: false, kind: 'slow', caseId: 'x' }
]
const ids = (patch: Partial<ResultFilter>) => narrow(entries, (entry) => entry, { ...NO_FILTER, ...patch }, NOW).map((entry) => entry.id).join('')

describe('filtering results', () => {
  it('narrows by day, kind, result, time and case', () => {
    expect(ids({})).toBe('abcd')
    expect(ids({ when: 'today' })).toBe('a')
    expect(ids({ when: 'week' })).toBe('ab')
    expect(ids({ when: 'month' })).toBe('abc')
    expect(ids({ when: 'dates', from: '2026-11-30', to: '2026-12-27' })).toBe('cd')
    expect(ids({ when: 'dates', to: '2026-11-30' })).toBe('d')
    expect(ids({ kind: 'one-handed' })).toBe('b')
    expect(ids({ outcome: 'missed' })).toBe('c')
    expect(ids({ than: 'under', seconds: 15 })).toBe('a')
    expect(ids({ than: 'over', seconds: 15 })).toBe('d')
    expect(ids({ caseId: 'x' })).toBe('d')
  })

  it('puts the missed ones last from either end', () => {
    const order = (which: ResultFilter['order']) => inOrder(entries, (entry) => entry, which).map((entry) => entry.id).join('')
    expect(order('newest')).toBe('abcd')
    expect(order('fastest')).toBe('abdc')
    expect(order('slowest')).toBe('dbac')
  })

  it('says what it counts', () => {
    const say = (count: number, patch: Partial<ResultFilter>) => inWords(count, ['solve', 'solves'], { ...NO_FILTER, ...patch })
    expect(say(12, { kind: 'one-handed', when: 'week' })).toBe('12 solves, one-handed, this week')
    expect(say(1, { than: 'under', seconds: 15 })).toBe('1 solve, under 15')
    expect(say(3, { when: 'dates', from: '2026-12-24', to: '2026-12-24' })).toBe('3 solves, on Dec 24')
  })
})
