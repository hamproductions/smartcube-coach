import { describe, expect, it } from 'vitest'
import { Alg } from 'cubing/alg'
import { puzzles } from 'cubing/puzzles'
import { edgeOrientationFrom, generateEdgeOrientationPrompt, generateEdgeTrackingPrompt, generatePairTrackingPrompt, gradeEdgeOrientation, gradeEdgeTracking, gradePairTracking } from './tracking'

describe('edge tracking', () => {
  it('generates reproducible legal edge-location prompts', () => {
    const prompt = generateEdgeTrackingPrompt('tracking-001')

    expect(generateEdgeTrackingPrompt('tracking-001')).toEqual(prompt)
    expect(prompt.moves).toHaveLength(6)
    expect(['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR']).toContain(prompt.answer)
  })

  it('grades an edge location without accepting a different slot', () => {
    const prompt = generateEdgeTrackingPrompt('tracking-002')

    expect(gradeEdgeTracking(prompt, prompt.answer.toLowerCase())).toBe(true)
    expect(gradeEdgeTracking(prompt, 'ZZ')).toBe(false)
  })

  it('generates and grades an orientation prompt from cubie state', () => {
    const prompt = generateEdgeOrientationPrompt('orientation-001')

    expect(generateEdgeOrientationPrompt('orientation-001')).toEqual(prompt)
    expect(prompt.moves).toHaveLength(6)
    expect(['oriented', 'flipped']).toContain(prompt.answer)
    expect(gradeEdgeOrientation(prompt, prompt.answer.toUpperCase())).toBe(true)
  })

  it('gives the true orientation when the round starts from a scrambled cube', async () => {
    const puzzle = await puzzles['3x3x3'].kpuzzle()
    const slots = ['UF', 'UR', 'UB', 'UL', 'DF', 'DR', 'DB', 'DL', 'FR', 'FL', 'BR', 'BL']
    const start = puzzle.defaultPattern().applyAlg(new Alg("R F' U2 L B D' F R2 U' B2 L' F U"))
    let flippedStarts = 0
    for (let round = 1; round <= 40; round += 1) {
      const made = generateEdgeOrientationPrompt(`orientation-${round}`)
      const slot = slots.findIndex((name) => [...name].every((side) => made.target.includes(side)))
      const piece = start.patternData.EDGES.pieces[slot]
      flippedStarts += start.patternData.EDGES.orientation[slot]
      const end = start.applyAlg(new Alg(made.moves.join(' '))).patternData.EDGES
      expect(edgeOrientationFrom(made, start).answer).toBe(end.orientation[end.pieces.indexOf(piece)] ? 'flipped' : 'oriented')
      expect(edgeOrientationFrom(made, puzzle.defaultPattern())).toEqual(made)
    }
    expect(flippedStarts).toBeGreaterThan(5)
  })

  it('tracks a corner-edge pair through the same legal move stream', () => {
    const prompt = generatePairTrackingPrompt('pair-001')

    expect(generatePairTrackingPrompt('pair-001')).toEqual(prompt)
    expect(prompt.moves).toHaveLength(8)
    expect(gradePairTracking(prompt, prompt.answer.toLowerCase())).toBe(true)
  })
})
