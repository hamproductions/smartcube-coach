import { describe, expect, it } from 'vitest'
import { dropStatus, recordDrop, reconnectDelayMs } from './reconnect'

describe('reconnect policy', () => {
  it('speaks of the battery after the fourth drop in half a minute, and forgets older ones', () => {
    const drops = [1000, 2000, 3000].reduce(recordDrop, [] as number[])
    expect(dropStatus(drops)).toMatch(/Turn a side to reconnect/)
    expect(dropStatus(recordDrop(drops, 4000))).toMatch(/keeps losing its connection/)
    expect(recordDrop(drops, 40_000)).toEqual([40_000])
  })

  it('waits longer with every drop, but never for long', () => {
    expect([[1], [1, 2, 3], Array(50).fill(1)].map(reconnectDelayMs)).toEqual([400, 1200, 5000])
  })
})
