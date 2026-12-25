import { describe, expect, it } from 'vitest'
import { ollCases, pllCases } from '../algorithmCatalogue'
import { f2lCatalogue } from '../f2lCatalogue'
import { fingerTricks } from './fingerTricks'

const said = (algorithm: string) => fingerTricks(algorithm).map(({ move, text }) => `${move} ${text}`)

describe('finger tricks', () => {
  it('turns a T perm the way written guides do', () => {
    // https://cubealgs.com/pll/t-perm/: right wrist for R, right index for the first U, left index for every U'.
    expect(said("R U R' U' R' F R2 U' R' U' R U R' F'")).toEqual([
      'R Right wrist', 'U Right index', "R' Right wrist", "U' Left index", "R' Right wrist", 'F Right index', 'R2 Right wrist',
      "U' Left index", "R' Right wrist", "U' Left index", 'R Right wrist', 'U Left index, push', "R' Right wrist", "F' Right thumb"
    ])
  })

  it('says something about every turn of every OLL, PLL and F2L algorithm', () => {
    for (const entry of [...ollCases, ...pllCases, ...f2lCatalogue]) {
      const motions = fingerTricks(entry.algorithm)
      expect(motions.map(({ move }) => move).join(' '), entry.name).toBe(entry.algorithm.replace(/2'/g, '2'))
      for (const motion of motions) expect(motion.hand !== undefined || /^[xyz]/.test(motion.move), `${entry.name} ${motion.move}`).toBe(true)
    }
  })

  it('tells slice turns apart, and never gives a single top turn to the middle finger', () => {
    expect(said("M2 U M' U2 M")).toEqual(['M2 Left middle', 'U Right index', "M' Left middle", 'U2 Right index, then middle', 'M Left middle, push'])
    for (const entry of [...ollCases, ...pllCases]) for (const { move, parts } of fingerTricks(entry.algorithm)) if (/^[Uu]'?$/.test(move)) expect(parts, entry.name).toEqual(['index'])
  })

  it('says when to take a new grip', () => {
    expect(fingerTricks("x R2 F R F' R U2 r' U r U2 x'")[0].grip).toMatch(/^Start with the left thumb underneath/)
    expect(fingerTricks("R U R' U'").every(({ grip }) => !grip)).toBe(true)
  })
})
