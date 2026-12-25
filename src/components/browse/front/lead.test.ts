import { describe, expect, it } from 'vitest'
import { demoSolves } from './lead.fixture'
import { GUIDES, guideById } from '../content'
import { AIMS, pickLead } from './lead'

describe('the guide that leads the page', () => {
  it('points at guides that exist, in the topic they were chosen for', () => {
    for (const aim of AIMS) expect(guideById(aim.id)?.topic, aim.id).toBe(aim.topic)
  })

  it('says nothing about a reader it knows nothing of', () => {
    expect(pickLead(GUIDES, undefined)).toEqual({ guide: guideById('plan-the-cross') })
    expect(pickLead(GUIDES, { solves: [], stages: [], attempts: [] })).toEqual({ guide: guideById('plan-the-cross') })
    expect(pickLead(GUIDES, { solves: demoSolves(11, 700), stages: [], attempts: [] })?.why).toBeUndefined()
  })

  it('follows what costs the most in the solves, and says how many it read', () => {
    const lead = pickLead(GUIDES, { solves: demoSolves(20, 700), stages: [], attempts: [] })
    expect(lead?.guide.id).toBe('stop-less')
    expect(lead?.why).toContain('Your last 20 solves')
  })
})
