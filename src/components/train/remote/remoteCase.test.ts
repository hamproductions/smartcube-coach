import { Alg } from 'cubing/alg'
import type { KPuzzle } from 'cubing/kpuzzle'
import { puzzles } from 'cubing/puzzles'
import { beforeAll, describe, expect, it } from 'vitest'
import { cmllCases, collCases, toAlgorithmRecord } from '../../../domain/algorithmCatalogue'
import { buildF2lCases } from '../../../domain/f2lCases'
import { faceTurnsOnly } from '../../../domain/faceTurnsOnly'
import { reorientToSolvedCenters } from '../../../domain/lastLayer'
import type { AlgorithmRecord } from '../../../domain/models'
import { defaultAlgorithms, f2lCatalogueRecords } from '../../../domain/training'
import { heldSetup } from '../../../domain/heldSetup'
import { CUBEDEX_SETS_NEW_TO_THIS_APP } from '../../../domain/cubedex/defaultAlgs'
import { cubedexRecords } from '../cases/catalogue'
import { GRIPS, STRAIGHT } from './grips'
import { RemoteCase } from './remoteCase'

let puzzle: KPuzzle
let records: AlgorithmRecord[]

const quarters = (algorithm: string) => faceTurnsOnly(algorithm.replace(/[()]/g, ' ').replace(/2'/g, '2')).moves
  .flatMap((move) => move.endsWith('2') ? [move[0], move[0]] : [move])

/** What a cube reports when it is held another way. */
const heldAs = (grip: string, move: string) => 'URFDLB'[grip.indexOf(move[0])] + move.slice(1)

const settled = (alg: string) => {
  const pattern = puzzle.defaultPattern().applyAlg(new Alg(alg))
  return reorientToSolvedCenters(pattern) ?? pattern
}

beforeAll(async () => {
  puzzle = await puzzles['3x3x3'].kpuzzle()
  records = [
    ...defaultAlgorithms,
    ...f2lCatalogueRecords(await buildF2lCases(['FR', 'FL', 'BL', 'BR'])),
    ...[...collCases, ...cmllCases].map((entry) => toAlgorithmRecord(entry)),
    ...CUBEDEX_SETS_NEW_TO_THIS_APP.filter((set) => !['ZBLL', 'ZBLS', 'OLLCP'].includes(set)).flatMap((set) => cubedexRecords(set))
  ]
})

describe('a case moved by a cube in any state', () => {
  it('has cases to check', () => expect(records.length).toBeGreaterThan(300))

  it('is solved by its own algorithm, and never earlier shows another cube than the turns made', () => {
    const wrong: string[] = []
    for (const record of records) {
      const remote = new RemoteCase(puzzle, record, STRAIGHT, true)
      const made: string[] = []
      for (const move of quarters(record.algorithm)) {
        if (remote.solved) {
          const rest = quarters(record.algorithm).slice(made.length)
          if (rest.some((left) => left[0] !== 'U')) wrong.push(`${record.set} ${record.algorithm}: done before ${rest.join(' ')}`)
          break
        }
        made.push(move)
        remote.turn(move)
        const screen = settled([heldSetup(record.setup), ...remote.shown].join(' '))
        const hands = settled([heldSetup(record.setup), ...made].join(' '))
        if (!remote.isHalfway && !screen.isIdentical(hands)) wrong.push(`${record.set} ${record.algorithm}: ${remote.shown.join(' ')}`)
      }
      if (!remote.solved) wrong.push(`${record.set} ${record.algorithm} not solved`)
    }
    expect(wrong).toEqual([])
  })

  it('shows wide turns, slices and rotations as the hands make them', () => {
    const odd: string[] = []
    for (const record of records.filter((entry) => /[a-zMES]/.test(entry.algorithm))) {
      const remote = new RemoteCase(puzzle, record, STRAIGHT, true)
      for (const move of quarters(record.algorithm)) if (!remote.solved) remote.turn(move)
      const shown = remote.shown.filter((move) => /[a-zMES]/.test(move)).map((move) => move[0]).join('')
      const written = remote.steps.slice(0, remote.done).filter((move) => /[a-zMES]/.test(move)).map((move) => move[0]).join('')
      if (!shown && written) odd.push(`${record.algorithm}: ${remote.shown.join(' ')}`)
    }
    expect(odd).toEqual([])
  })

  it('is solved however the cube is held, and knows the hold afterwards', () => {
    const wrong: string[] = []
    for (const record of records.filter((_, index) => index % 7 === 0)) for (const grip of GRIPS) {
      const remote = new RemoteCase(puzzle, record)
      for (const move of quarters(record.algorithm)) if (!remote.solved) remote.turn(heldAs(grip, move))
      if (!remote.solved) wrong.push(`${record.algorithm} held ${grip}`)
      else if (remote.showsHold && remote.grip !== grip) wrong.push(`${record.algorithm} held ${grip}, taken for ${remote.grip}`)
    }
    expect(wrong).toEqual([])
  })

  it('does not count the right algorithm from the wrong side once the hold is known, but offers that hold', () => {
    const record = defaultAlgorithms.find((entry) => entry.set === 'PLL' && !/[a-zMES]/.test(entry.algorithm))!
    const other = GRIPS[1]
    const remote = new RemoteCase(puzzle, record, STRAIGHT, true)
    for (const move of quarters(record.algorithm)) remote.turn(heldAs(other, move))
    expect(remote.solved).toBe(false)
    expect(remote.otherGrip).toBe(other)
    const again = new RemoteCase(puzzle, record, STRAIGHT, true, [other])
    for (const move of quarters(record.algorithm)) again.turn(heldAs(other, move))
    expect(again.solved).toBe(true)
  })

  it('follows a wrong turn and the way back', () => {
    const record = defaultAlgorithms.find((entry) => entry.set === 'PLL' && !/[a-zMES]/.test(entry.algorithm))!
    const remote = new RemoteCase(puzzle, record, STRAIGHT, true)
    const moves = quarters(record.algorithm)
    moves.slice(0, 3).forEach((move) => remote.turn(move))
    const before = remote.done
    remote.turn('D')
    remote.turn('L')
    expect(remote.wayBack).toEqual(["L'", "D'"])
    remote.turn("L'")
    remote.turn("D'")
    expect(remote.wayBack).toEqual([])
    expect(remote.done).toBe(before)
    moves.slice(3).forEach((move) => remote.turn(move))
    expect(remote.solved).toBe(true)
  })
})
