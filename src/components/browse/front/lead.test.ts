import { describe, expect, it } from 'vitest'
import { demoSolves } from './lead.fixture'
import { GUIDES, guideById } from '../content'
import { AIMS, pickLead } from './lead'
import type { StageRecord } from '../../../domain/models'

describe('the guide that leads the page', () => {
  it('points at guides that exist, in the topic they were chosen for', () => {
    for (const aim of AIMS) expect(guideById(aim.id)?.topic, aim.id).toBe(aim.topic)
  })

  it('says nothing about a reader it knows nothing of', () => {
    expect(pickLead(GUIDES, undefined)).toEqual({ guide: guideById('plan-the-cross') })
    expect(pickLead(GUIDES, { solves: [], stages: [], attempts: [] })).toEqual({ guide: guideById('plan-the-cross') })
    expect(pickLead(GUIDES, { solves: demoSolves(11, 700), stages: [], attempts: [] })?.why).toBeUndefined()
  })

  it('calls a pair a pair', () => {
    const solves = demoSolves(11, 130)
    const stages = solves.map((solve, index) => ({ id: solve.id, solveId: solve.id, name: 'F2L 2', caseId: index % 3 ? 'f2l-fr-3' : 'f2l-fr-36', recognitionMs: index % 3 ? 300 : 2500, executionMs: 1000, moveCount: 8, turns: 8, neededTurns: 8 }) as StageRecord)
    expect(pickLead(GUIDES, { solves, stages, attempts: [] })?.why).toBe('Of all your pairs this one costs you the most: you take too long to see it.')
  })

  it('follows what costs the most in the solves, and says how many it read', () => {
    const lead = pickLead(GUIDES, { solves: demoSolves(20, 700), stages: [], attempts: [] })
    expect(lead?.guide.id).toBe('stop-less')
    expect(lead?.why).toContain('Your last 20 solves')
  })
})
