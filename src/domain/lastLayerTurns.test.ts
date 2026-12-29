import { expect, it } from 'vitest'
import { pllCases } from './algorithmCatalogue'
import { betterAlgorithmFor } from './betterAlgorithm'
import { coachCatalogue } from './coachCatalogue'
import { segmentCfop } from './reconstruction'
import { stageAdvice } from './stageAdvice'
import { countWritten } from './turnCount'

/** What a cube reports for the slices of these algorithms. The core turns with a slice, so the sides change their names. */
const REPORTED: Record<string, string> = {
  'pll-h': "R L' R L' D R L' R L' U U R L' R L' D R L' R L'",
  'pll-ua': "R L' R L' D R L' F F R' L D R L' R L'"
}

it.each(Object.keys(REPORTED))('does not count a slice of %s twice', async (caseId) => {
  const before = "F R' D2 L U R U' R' U' L' U L U L U' L' U' R' U R R U R' U R U2 R'".split(' ')
  const known = pllCases.find((entry) => entry.id === caseId)!
  const solution = [...before, ...REPORTED[caseId].split(' ')]
  const undone = [...solution].reverse().map((move) => (move.endsWith("'") ? move[0] : move.endsWith('2') ? move : `${move}'`)).join(' ')
  const stages = await segmentCfop(undone, solution.map((move, index) => ({ move, timestamp: index * 100 })))
  const pll = stages.find((stage) => stage.name === 'PLL')!
  expect(pll.caseId).toBe(caseId)
  expect(pll.turns).toBe(known.algorithm.split(' ').length)
  expect(betterAlgorithmFor(pll, coachCatalogue([]))).toBeUndefined()
  expect(stageAdvice(pll, stages) ?? '').not.toMatch(/would do/)
}, 60_000)

it('counts turns as they are written', () => {
  expect(countWritten(["R", "L'", "R", "L'"])).toBe(1)
  expect(countWritten(["R", "R", "L'", "L'"])).toBe(1)
  expect(countWritten("R U R' U' R' F R R U' R' U' R U R' F'".split(' '))).toBe(14)
})
