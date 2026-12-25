import { describe, expect, it } from 'vitest'
import type { Block } from '../coaching/compose'
import { RUNGS } from '../coaching/skills'
import { readingFor } from './forCoach'

const text = { reps: 1, title: '', why: '', rule: '' }

describe('reading for a session', () => {
  it('has a guide for every step of both habits and a sheet for every kind of case', () => {
    for (const rung of Object.values(RUNGS).flat()) expect(readingFor({ id: rung.id, kind: 'skill', rung, ...text }), rung.id).toMatchObject({ guide: { id: expect.any(String) }, sheet: { id: expect.any(String) } })
    for (const focus of ['cross', 'flow'] as const) expect(readingFor({ id: 'solves', kind: 'solves', focus, ...text }).guide).toBeDefined()
    const cases = (kind: 'cases' | 'look', caseIds: string[]) => readingFor({ id: kind, kind, caseIds, ...text } as Block)
    expect(cases('cases', ['pll-v']).sheet?.id).toBe('pll')
    expect(cases('cases', ['oll-20']).sheet?.id).toBe('oll')
    expect(cases('cases', ['f2l-stuck-edge-1'])).toMatchObject({ guide: { id: 'stuck-edge' }, sheet: { id: 'f2l' } })
    expect(cases('look', ['oll-20', 'pll-e'])).toMatchObject({ guide: { id: 'pll-from-two-sides' }, sheet: { id: 'pll-two-sides' } })
  })
})
