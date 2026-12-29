import { expect, it } from 'vitest'
import { ollCases } from './algorithmCatalogue'
import { caseTitle } from './caseTitle'
import { cubedexSubsetsForCategory } from './cubedex/defaultAlgs'

/** The names two lists agree on: https://puzzletip.com/oll-algorithms/ and https://cubefluent.com/en/guide/oll/ (from the speedsolving.com wiki). */
const SHAPES: Array<[number, string]> = [
  [5, 'Lefty Square'], [6, 'Righty Square'], [7, 'Lightning'], [8, 'Reverse Lightning'], [24, 'Chameleon'], [25, 'Bowtie'],
  [28, 'Stealth'], [36, 'Wario'], [37, 'Mounted Fish'], [38, 'Mario'], [39, 'Fung'], [40, 'Anti-Fung'], [57, 'Mummy']
]

it.each(SHAPES)('calls OLL %i what cubers call it', (number, name) => {
  expect(caseTitle(ollCases[number - 1].name)).toBe(name)
})

it('has a name of its own for every OLL, and shows the corrected one for a case stored before', () => {
  expect(new Set(ollCases.map((entry) => caseTitle(entry.name))).size).toBe(57)
  expect(caseTitle('OLL 25 Anti-Bowtie')).toBe('Bowtie')
  expect(['OLL 57 H', 'OLL 24 Bowtie', 'OLL 7 Mario', 'OLL 4 Mounted Fish'].map(caseTitle)).toEqual(['Mummy', 'Chameleon', 'Lightning', 'Mouse'])
  for (const { name } of ollCases) expect(caseTitle(name)).toBe(name.replace(/^OLL \d+ /, ''))
})

it('leaves a name alone that a solver gave a case of their own', () => {
  expect(caseTitle('OLL 27 left hand')).toBe('left hand')
})

it('puts a square under squares and a lightning under lightnings', () => {
  const family = (number: number) => cubedexSubsetsForCategory('OLL').find((subset) => subset.algorithms.some((entry) => entry.name.startsWith(`OLL-${number} `)))?.subset
  expect([5, 6].map(family)).toEqual(['Square', 'Square'])
  expect([7, 8, 39, 40].map(family)).toEqual(Array(4).fill('Lightning Bolts'))
})
