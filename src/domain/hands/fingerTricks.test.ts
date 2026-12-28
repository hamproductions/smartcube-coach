import { describe, expect, it } from 'vitest'
import { ollCases, pllCases } from '../algorithmCatalogue'
import { f2lCatalogue } from '../f2lCatalogue'
import { caseRecords } from '../../coaching/run/caseRecords'
import { reachesGoal, tokens, withTopTurned } from '../../components/train/cases/caseState'
import { puzzles } from 'cubing/puzzles'
import { fingerTricks, handsFor, readWritten } from './fingerTricks'
import { filmOf, filmedCases } from './onFilm'
import { WRITTEN } from './written'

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
    expect(said("M2 U M' U2 M")).toEqual(['M2 Left ring, then middle', 'U Right index', "M' Left middle", 'U2 Right index, then middle', 'M Left middle, push'])
    for (const entry of [...ollCases, ...pllCases]) for (const { move, parts } of fingerTricks(entry.algorithm)) if (/^[Uu]'?$/.test(move)) expect(parts, entry.name).toEqual(['index'])
  })

  it('says when to take a new grip', () => {
    expect(fingerTricks("x R2 F R F' R U2 r' U r U2 x'")[0].grip).toMatch(/^Start with the left thumb underneath/)
    expect(fingerTricks("R U R' U'").every(({ grip }) => !grip)).toBe(true)
  })

  it('takes the written fingers where there are any, and the thumb always ends up where a wrist can be', () => {
    for (const entry of WRITTEN) {
      const motions = readWritten(entry)
      expect(motions.map(({ move }) => move).join(' ')).toBe(entry.algorithm)
      for (const { thumbs } of motions) expect(Math.abs(thumbs.right), entry.algorithm).toBeLessThanOrEqual(2)
      for (const { move, parts, hand } of motions) if (/^[UD]/.test(move)) expect(parts[0] !== 'wrist' && hand !== undefined, `${entry.algorithm} ${move}`).toBe(true)
    }
    const gd = handsFor("R U R' (U' D) R2 U' R U' R' U R' U R2 D' U2")
    expect(gd.by).toBe('Mats Valk')
    expect(gd.motions.map(({ move, text }) => `${move} ${text}`)).toContain('U Right little')
    expect(handsFor("R2 U' R U' R U R' U R2 (D' U) R U' R' D").by).toBe('J Perm')
  })

  it('shows the turns of the algorithm itself, in its own order, with top turns before and after', () => {
    for (const { algorithm, name } of [...ollCases, ...pllCases]) expect(handsFor(algorithm).motions.map(({ move }) => move), name).toEqual(tokens(algorithm.replace(/2'/g, '2')))
    const ga = handsFor("U R2 U R' U R' U' R U' R2 U' D R' U R D' U2")
    expect(ga.by).toBe('Mats Valk')
    expect(ga.motions.map(({ move }) => move).join(' ')).toBe("U R2 U R' U R' U' R U' R2 U' D R' U R D' U2")
    expect(ga.motions.find(({ move }) => move === 'D')).toMatchObject({ hand: 'left', parts: ['ring'] })
    expect(handsFor("R2 U' R U' R U R' U R2 D' U R U' R' D").motions.map(({ isTogether }) => Boolean(isTogether)).indexOf(true)).toBe(10)
  })

  it('draws a double turn the way it is made', () => {
    const doubles = (algorithm: string) => handsFor(algorithm).motions.filter(({ move }) => move.includes('2')).map(({ move, isBackwards }) => `${move}${isBackwards ? "'" : ''}`)
    expect(doubles("R2 U' R U' R U R' U R2 U D' R U' R' D")).toEqual(["R2'", 'R2'])
    expect(doubles("R' U' R U D' R2 U R' U R U' R U' R2 D")).toEqual(['R2', "R2'"])
    expect(doubles("M2 U M U2 M' U M2")).toEqual(["M2'", 'U2', "M2'"])
    for (const { algorithm } of [...ollCases, ...pllCases]) for (const { move, hand, isBackwards, parts } of handsFor(algorithm).motions) {
      if (/^[FB]2/.test(move)) expect(Boolean(isBackwards), algorithm).toBe(hand === (parts.includes('ring') ? 'right' : 'left'))
      if (move === 'U2') expect(Boolean(isBackwards)).toBe(hand === 'left')
      if (move === 'R2' && parts[0] === 'wrist') expect(typeof isBackwards).toBe('boolean')
    }
  })

  it('puts single written turns into a worked-out algorithm, and says so', () => {
    const { by, motions, sources } = handsFor("l' U R' D2 R U' R' D2 R2")
    expect(by).toBeUndefined()
    expect(motions.filter(({ move }) => move === 'D2').map(({ text }) => text)).toEqual(['Left ring and little', 'Left ring and little'])
    expect(sources).toHaveLength(1)
    expect(handsFor("R U R' U'")).toMatchObject({ sources: [] })
  })

  it('knows a film for every OLL and PLL, each with an algorithm that solves the case', async () => {
    const puzzle = await puzzles['3x3x3'].kpuzzle()
    expect(filmedCases).toHaveLength(ollCases.length + pllCases.length)
    for (const [id, record] of caseRecords(filmedCases, [])) {
      const moves = tokens(filmOf(id)!.algorithm)
      expect((['', 'U', 'U2', "U'"] as const).some((top) => reachesGoal(puzzle, withTopTurned(record, top), moves)), id).toBe(true)
    }
  })
})
