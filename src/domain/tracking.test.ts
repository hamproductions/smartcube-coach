import { describe, expect, it } from 'vitest'
import { Alg } from 'cubing/alg'
import { puzzles } from 'cubing/puzzles'
import { CORNER_SLOTS, EDGE_SLOTS, pieceIn, slotIndex } from './pieceSlots'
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
    const start = puzzle.defaultPattern().applyAlg(new Alg("R F' U2 L B D' F R2 U' B2 L' F U"))
    let flippedStarts = 0
    for (let round = 1; round <= 40; round += 1) {
      const made = generateEdgeOrientationPrompt(`orientation-${round}`)
      const slot = slotIndex(EDGE_SLOTS, made.target)
      const piece = start.patternData.EDGES.pieces[slot]
      flippedStarts += start.patternData.EDGES.orientation[slot]
      const end = start.applyAlg(new Alg(made.moves.join(' '))).patternData.EDGES
      expect(edgeOrientationFrom(made, start).answer).toBe(end.orientation[end.pieces.indexOf(piece)] ? 'flipped' : 'oriented')
      expect(edgeOrientationFrom(made, puzzle.defaultPattern())).toEqual(made)
    }
    expect(flippedStarts).toBeGreaterThan(5)
  })

  it('names slots and pieces the way the puzzle does', async () => {
    const solved = (await puzzles['3x3x3'].kpuzzle()).defaultPattern()
    for (const side of ['U', 'R', 'F', 'D', 'L', 'B']) {
      const turned = solved.applyMove(side)
      for (const name of [...EDGE_SLOTS, ...CORNER_SLOTS]) expect(pieceIn(turned, name) !== name, `${side} ${name}`).toBe(name.includes(side))
    }
    expect(pieceIn(solved.applyMove('F'), 'FR')).toBe('UF')
    expect(pieceIn(solved.applyMove('R'), 'UBR')).toBe('UFR')
  })

  it('tracks a corner-edge pair through the same legal move stream', () => {
    const prompt = generatePairTrackingPrompt('pair-001')

    expect(generatePairTrackingPrompt('pair-001')).toEqual(prompt)
    expect(prompt.moves).toHaveLength(8)
    expect(gradePairTracking(prompt, prompt.answer.toLowerCase())).toBe(true)
  })
})
