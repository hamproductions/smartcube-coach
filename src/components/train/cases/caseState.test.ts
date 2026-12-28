import { describe, expect, it } from 'vitest'
import { Alg } from 'cubing/alg'
import { puzzles } from 'cubing/puzzles'
import { cmllCases, collCases, eollCases, toAlgorithmRecord } from '../../../domain/algorithmCatalogue'
import { buildF2lCases } from '../../../domain/f2lCases'
import { defaultAlgorithms, f2lCatalogueRecords } from '../../../domain/training'
import { caseDisplay, faceTurns, goalFor, patternMeetsGoal, reachesGoal, solverMove, toHoldFrame, tokens, withTopTurned } from './caseState'
import { cubedexRecords } from './catalogue'

const catalogue = [
  ...defaultAlgorithms,
  ...eollCases.map((entry) => toAlgorithmRecord(entry)),
  ...collCases.map((entry) => toAlgorithmRecord(entry)),
  ...cmllCases.map((entry) => toAlgorithmRecord(entry)),
  ...cubedexRecords('ZBLL')
]

describe('case state', () => {
  it('solves every case with its top turned, by one turn of the top at the start at most', async () => {
    const puzzle = await puzzles['3x3x3'].kpuzzle()
    const pairs = f2lCatalogueRecords(await buildF2lCases(['FR', 'FL', 'BL', 'BR']))
    const wrong = [...pairs, ...catalogue.filter(({ set }) => set !== 'ZBLL')].flatMap((record) => (['U', 'U2', "U'"] as const).map((top) => withTopTurned(record, top))).filter((record) => {
      const steps = tokens(record.algorithm).filter((token) => !token.startsWith('y'))
      return !reachesGoal(puzzle, record, tokens(record.algorithm)) || (steps[0][0] === 'U' && steps[1][0] === 'U')
    })
    expect(wrong.map((record) => [record.id, record.algorithm])).toEqual([])
  }, 60_000)

  it('holds every catalogued case the way its algorithm starts, and replays that algorithm to solved', async () => {
    const puzzle = await puzzles['3x3x3'].kpuzzle()
    const solved = puzzle.defaultPattern()
    const wrong = catalogue.filter((record) => {
      const display = caseDisplay(puzzle, record)
      const shown = solved.applyAlg(new Alg(display.setup.join(' ')))
      const replayed = shown.applyAlg(new Alg(display.replay.join(' ')))
      const centresHome = shown.patternData.CENTERS.pieces.every((piece, index) => piece === index)
      return !centresHome || display.replay.join(' ') !== faceTurns(record.algorithm).join(' ') || !patternMeetsGoal(puzzle, replayed, 'solved')
    })
    expect(wrong.map((record) => record.name)).toEqual([])
  })

  it('accepts the catalogued algorithm, turned as face turns from the shown frame, as solving its own case', async () => {
    const puzzle = await puzzles['3x3x3'].kpuzzle()
    const failing = catalogue.filter((record) => !reachesGoal(puzzle, record, caseDisplay(puzzle, record).replay))
    expect(failing.map((record) => record.name)).toEqual([])
  })

  it('accepts any OLL algorithm that orients the last layer, and rejects one that does not', async () => {
    const puzzle = await puzzles['3x3x3'].kpuzzle()
    const sune = defaultAlgorithms.find((record) => record.name === 'OLL 27 Sune')!
    expect(goalFor(sune)).toBe('oriented')
    expect(reachesGoal(puzzle, sune, "R U R' U R U2 R'".split(' '))).toBe(true)
    expect(reachesGoal(puzzle, sune, "R U R' U R U2 R' U".split(' '))).toBe(true)
    expect(reachesGoal(puzzle, sune, "R U R' U".split(' '))).toBe(false)
  })

  it('accepts what a set is there to solve, whatever it leaves of the rest', async () => {
    const puzzle = await puzzles['3x3x3'].kpuzzle()
    const coll = catalogue.find((record) => record.set === 'COLL')!
    const { replay } = caseDisplay(puzzle, coll)
    const edgesSwapped = "R U' R U R U R U' R' U' R2".split(' ')
    expect(reachesGoal(puzzle, coll, [...replay, ...edgesSwapped])).toBe(true)
    expect(reachesGoal(puzzle, coll, [...replay, ...faceTurns("R U R' U' R' F R2 U' R' U' R U R' F'")])).toBe(false)
    const cmll = catalogue.find((record) => record.set === 'CMLL')!
    expect(reachesGoal(puzzle, cmll, [...caseDisplay(puzzle, cmll).replay, 'R', "L'"])).toBe(true)
    expect(reachesGoal(puzzle, cmll, [...caseDisplay(puzzle, cmll).replay, 'R'])).toBe(false)
  })

  it('reads the tracked cube in the hold the solver uses', async () => {
    const puzzle = await puzzles['3x3x3'].kpuzzle()
    expect(toHoldFrame(puzzle, puzzle.defaultPattern().applyAlg('R'), 'z2').isIdentical(puzzle.defaultPattern().applyAlg('L'))).toBe(true)
  })

  it('reads cube moves in the solver frame for a yellow-top hold', () => {
    expect(['D', "L'", 'F', 'U2'].map((move) => solverMove(move, 'z2'))).toEqual(['U', "R'", 'F', 'D2'])
    expect(solverMove("R'", '')).toBe("R'")
  })
})
