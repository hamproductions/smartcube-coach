import { Alg } from 'cubing/alg'
import { cube3x3x3 } from 'cubing/puzzles'
import { describe, expect, it } from 'vitest'
import { ollCases, pllCases } from './algorithmCatalogue'
import { TRIGGERS, backwards, chunks, mirrored } from './triggers'

describe('algorithm chunks', () => {
  it('never changes a turn or its order', () => {
    for (const entry of [...ollCases, ...pllCases]) expect(chunks(entry.algorithm).flatMap((chunk) => chunk.moves).join(' '), entry.name).toBe(entry.algorithm)
  })

  it('reads the longest run it knows', () => {
    expect(chunks("R U R' U' R' F R F'").map((chunk) => chunk.trigger?.id)).toEqual(['sexy', 'sledge'])
    expect(chunks("R U R' U R U2 R'").map((chunk) => chunk.trigger?.id)).toEqual(['insert', undefined, 'insert-two'])
  })

  it('undoes every run with its backwards version', async () => {
    const solved = (await cube3x3x3.kpuzzle()).defaultPattern()
    for (const { moves } of TRIGGERS) expect(solved.applyAlg(new Alg(`${moves} ${backwards(moves)}`)).isIdentical(solved), moves).toBe(true)
  })

  it('has the mirror and the reverse of every run in the list', () => {
    const known = TRIGGERS.map((trigger) => trigger.moves)
    for (const { moves } of TRIGGERS) {
      expect(known).toContain(mirrored(moves))
      expect(known).toContain(backwards(moves))
    }
    expect(mirrored("R U2 R'", 'front-back')).toBe("R' U2 R")
  })
})
