import { describe, expect, it } from 'vitest'
import { readInspectionAt } from './useInspectionClock'

describe('inspection', () => {
  it('counts down from 15 with a call at 8 and at 12', () => {
    expect(readInspectionAt(0, false)).toEqual({ text: '15', call: undefined, mood: 'calm' })
    expect(readInspectionAt(8, false)).toMatchObject({ text: '7', call: '8 seconds', mood: 'soon' })
    expect(readInspectionAt(12.4, false)).toMatchObject({ text: '3', call: '12 seconds', mood: 'late' })
  })

  it('speaks of a penalty only when penalties count', () => {
    expect(readInspectionAt(18, false).text).toBe('0')
    expect([15, 15.1, 17.1].map((seconds) => readInspectionAt(seconds, true).text)).toEqual(['0', '+2', 'DNF'])
  })
})
