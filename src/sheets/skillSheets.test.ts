import { Alg } from 'cubing/alg'
import { cube3x3x3 } from 'cubing/puzzles'
import type { KPuzzle } from 'cubing/kpuzzle'
import { beforeAll, describe, expect, it } from 'vitest'
import { crossDepthOf } from '../domain/crossSolver'
import { heldSetup } from '../domain/heldSetup'
import { reorientToSolvedCenters } from '../domain/lastLayer'
import { patternToFacelets } from '../domain/cubedex/cubeUtils'
import { EDGE_SLOTS } from '../domain/pieceSlots'
import { defaultAlgorithms, deriveTwoSidedRecognitionView } from '../domain/training'
import { catalogueCases } from '../domain/algorithmCatalogue'
import { CROSS_GROUPS, edgeStickers } from './skillCross'
import { INSERTS, INSERT_SLOTS, TOP_SPOTS, insertEffect, verdict } from './skillInserts'
import { LOOKS, PLL_VIEWS, cueHolds, patternsOf, nearHome, pllViews, topTurnsFor, withoutTopTurn, type Look } from './skillPll'
import { TRIGGER_ROWS } from './skillTriggers'

let puzzle: KPuzzle
beforeAll(async () => { puzzle = await cube3x3x3.kpuzzle() })

describe('what each insert moves', () => {
  it('never touches the three slots that are not being filled', () => {
    for (const slot of INSERT_SLOTS) for (const { moves } of INSERTS[slot]) expect(insertEffect(puzzle, moves).slotsKept, moves).toEqual(INSERT_SLOTS.filter((other) => other !== slot))
  })

  it('puts one corner and one edge from the top into the slot', () => {
    for (const slot of INSERT_SLOTS) for (const { moves } of INSERTS[slot]) {
      const entering = Object.values(insertEffect(puzzle, moves).fates).filter((fate) => fate.kind === 'in').map((fate) => fate.to)
      expect(entering.sort(), moves).toEqual([{ FR: 'DFR', FL: 'DFL', BR: 'DBR', BL: 'DBL' }[slot], slot].sort())
    }
  })

  it('knows which spots each front right insert leaves whole', () => {
    const safe = (moves: string) => {
      const { fates } = insertEffect(puzzle, moves)
      return TOP_SPOTS.filter((spot) => fates[spot]?.kind === 'safe').map((spot) => (fates[spot].to === spot ? spot : `${spot}>${fates[spot].to}`))
    }
    expect(safe("R U R'")).toEqual(['UBR', 'UL>UB', 'UR', 'UFL>UBL', 'UF>UL'])
    expect(safe("R U' R'")).toEqual(['UBL>UFL', 'UBR', 'UB>UL', 'UL>UF', 'UR'].sort((a, b) => TOP_SPOTS.indexOf(a.split('>')[0]) - TOP_SPOTS.indexOf(b.split('>')[0])))
    expect(safe("F' U F")).toEqual(['UBL>UBR', 'UB>UR', 'UL>UB', 'UFL', 'UF'])
    expect(safe("R' F R F'")).toEqual(['UBL', 'UB', 'UL'])
    expect(safe("F R' F' R")).toEqual(['UBL', 'UB', 'UL'])
  })

  it('keeps a pair only when both pieces move as one with the top', () => {
    const effect = insertEffect(puzzle, "R U R'")
    expect(verdict(effect, ['UBR', 'UR'])).toBe('stays')
    expect(verdict(effect, ['UFL', 'UL'])).toBe('turns')
    expect(verdict(effect, ['UBR', 'UL'])).toBe('breaks')
    expect(verdict(effect, ['UB'])).toBe('goes-in')
  })

  it('agrees with playing the insert: a pair called whole can still be put away by turning the top and inserting it', () => {
    const solved = puzzle.defaultPattern()
    const placed = (setup: string, moves: string) => {
      const { CORNERS, EDGES } = solved.applyAlg(new Alg(`${setup} ${moves}`)).patternData
      return CORNERS.pieces[7] === 7 && CORNERS.orientation[7] === 0 && EDGES.pieces[10] === 10 && EDGES.orientation[10] === 0
    }
    // Takes the back right pair out so that it sits joined on the left edge and front left corner.
    const spots = ['UFL', 'UL']
    const free = ["R' U R", "R' U' R"].flatMap((out) => ['', 'U', 'U2', "U'"].map((turn) => ({ out, turn, setup: `${out} ${turn}` }))).filter(({ setup }) => {
      const { CORNERS, EDGES } = solved.applyAlg(new Alg(setup)).patternData
      return CORNERS.pieces[3] === 7 && EDGES.pieces[3] === 10
    })
    expect(free.length).toBeGreaterThan(0)
    const ways = ["R' U R", "R' U' R"].flatMap((put) => ['', 'U', 'U2', "U'"].map((turn) => `${turn} ${put}`))
    for (const { setup } of free) for (const { moves } of INSERTS.FR) {
      if (['stays', 'turns'].includes(verdict(insertEffect(puzzle, moves), spots))) expect(ways.some((way) => placed(setup, `${moves} ${way}`)), `${setup} ${moves}`).toBe(true)
    }
  })
})

describe('PLL from two sides', () => {
  it('holds every view cubing.js gives, and no other', async () => {
    const seen = new Map<string, string>()
    for (const [id, views] of Object.entries(PLL_VIEWS)) {
      const { setup } = defaultAlgorithms.find((record) => record.id === id)!
      const real = new Set<string>()
      for (const turn of ['', 'U', 'U2', "U'"]) {
        const { front, right } = await deriveTwoSidedRecognitionView(`${setup} ${turn}`)
        real.add(nearHome([...front, ...right].join('')))
      }
      expect([...real].sort(), id).toEqual([...views].sort())
      for (const view of views) { expect(seen.get(view), `${id} ${view}`).toBeUndefined(); seen.set(view, id) }
    }
    expect(Object.keys(PLL_VIEWS)).toHaveLength(21)
    expect(seen.size).toBe(71)
  })

  it('leads every view to its case: look, pattern, then the marked stickers', () => {
    const reached = LOOKS.flatMap((look) => patternsOf(look.id).flatMap(({ views }) => views.map((view) => {
      const left = views.filter((other) => view.cues.every((cue) => cueHolds(other.stickers, cue)))
      expect(new Set(left.map((other) => other.id)), `${view.id} ${view.stickers}`).toEqual(new Set([view.id]))
      return view.stickers as string
    })))
    expect(reached.sort()).toEqual(pllViews().map((view) => view.stickers).sort())
  })

  it('solves every view with the top turn and the algorithm written in its place on the back', async () => {
    const solved = puzzle.defaultPattern()
    for (const [id, views] of Object.entries(PLL_VIEWS)) {
      const { algorithm } = defaultAlgorithms.find((record) => record.id === id)!
      const turns = await topTurnsFor(algorithm)
      expect(Object.keys(turns).sort(), id).toEqual([...views].sort())
      for (const view of views) {
        const seen = solved.applyAlg(new Alg(`${heldSetup(new Alg(algorithm).invert().toString())} ${turns[view] && new Alg(turns[view]).invert().toString()}`))
        const done = reorientToSolvedCenters(seen.applyAlg(new Alg(`${turns[view]} ${algorithm}`)))!
        expect(['', 'U', 'U2', "U'"].some((last) => done.applyAlg(new Alg(last)).isIdentical(solved)), `${id} ${view}`).toBe(true)
      }
    }
  })

  it('folds a top turn that opens an algorithm into the brackets', async () => {
    const { algorithm } = defaultAlgorithms.find((record) => record.id === 'pll-t')!
    expect(withoutTopTurn(`U' ${algorithm}`)).toBe(algorithm)
    expect(withoutTopTurn(algorithm)).toBe(algorithm)
    const [plain, opened] = await Promise.all([topTurnsFor(algorithm), topTurnsFor(`U' ${algorithm}`)])
    const quarters = (turn: string) => ['', 'U', 'U2', "U'"].indexOf(turn)
    for (const view of PLL_VIEWS['pll-t']) expect(quarters(plain[view]), view).toBe((quarters(opened[view]) + 3) % 4)
  })

  it('counts what the eye catches the same way as the stickers say', () => {
    const counts = Object.fromEntries(LOOKS.map((look): [Look, number] => [look.id, patternsOf(look.id).reduce((sum, group) => sum + group.views.length, 0)]))
    expect(counts).toEqual({ bar: 10, 'two-lights': 7, 'one-lights': 18, 'two-blocks': 10, 'one-block': 16, none: 10 })
    expect(pllViews().every((view) => view.cues.length <= 2)).toBe(true)
  })
})

describe('cross edges', () => {
  const spots = CROSS_GROUPS.flatMap((group) => group.spots)
  const undo = (turns: string) => new Alg(turns).invert()

  it('covers every spot both ways round once', () => {
    expect(spots).toHaveLength(23)
    expect(new Set(spots.map((entry) => `${entry.spot}${entry.flat}`)).size).toBe(23)
    expect(new Set(spots.map((entry) => entry.spot))).toEqual(new Set(EDGE_SLOTS))
  })

  it('starts from the stickers in the picture and ends with the edge home and the others kept', () => {
    const solved = puzzle.defaultPattern()
    for (const entry of spots) for (const turns of entry.turns) {
      const before = solved.applyAlg(undo(turns))
      const facelets = patternToFacelets(before)
      for (const [facelet, colour] of Object.entries(edgeStickers(entry))) expect(facelets[Number(facelet)], `${entry.spot} ${turns}`).toBe(colour)
      expect(EDGE_SLOTS[before.patternData.EDGES.pieces.indexOf(4)]).toBe(entry.spot)
      const others = [5, 6, 7].filter((slot) => EDGE_SLOTS[slot] !== entry.spot)
      for (const slot of others) expect([before.patternData.EDGES.pieces[slot], before.patternData.EDGES.orientation[slot]], `${entry.spot} ${turns}`).toEqual([slot, 0])
    }
  })

  it('has no shorter way home', async () => {
    for (const entry of spots) {
      const lengths = new Set(entry.turns.map((turns) => turns.split(' ').length))
      expect(lengths.size).toBe(1)
      const start = EDGE_SLOTS.indexOf(entry.spot)
      const kept = [5, 6, 7].filter((slot) => slot !== start)
      const flip = entry.flat ? 0 : 1
      const least = kept.length === 3 ? await crossDepthOf([start, ...kept], [flip, 0, 0, 0]) : shortest(puzzle, start, flip, kept)
      expect(least, `${entry.spot} ${entry.flat}`).toBe([...lengths][0])
    }
  })
})

function shortest(kpuzzle: KPuzzle, slot: number, flip: number, kept: number[]) {
  const turns = ['U', 'R', 'F', 'D', 'L', 'B'].flatMap((face) => ['', '2', "'"].map((amount) => {
    const { permutation, orientationDelta } = (kpuzzle.algToTransformation(new Alg(`${face}${amount}`)).transformationData as unknown as Record<'EDGES', { permutation: number[]; orientationDelta: number[] }>).EDGES
    return permutation.reduce<number[]>((next, from, to) => { next[from * 2] = to * 2 + orientationDelta[to]; next[from * 2 + 1] = to * 2 + (1 - orientationDelta[to]); return next }, [])
  }))
  const goal = [8, ...kept.map((entry) => entry * 2)].join()
  let level = [[slot * 2 + flip, ...kept.map((entry) => entry * 2)]]
  const seen = new Set(level.map(String))
  for (let depth = 0; depth < 8; depth += 1) {
    if (level.some((state) => state.join() === goal)) return depth
    const next: number[][] = []
    for (const state of level) for (const turn of turns) {
      const moved = state.map((place) => turn[place])
      if (!seen.has(String(moved))) { seen.add(String(moved)); next.push(moved) }
    }
    level = next
  }
  return undefined
}

describe('triggers', () => {
  it('pictures only cases whose algorithm has the run in it', () => {
    for (const row of TRIGGER_ROWS) for (const id of row.cases) {
      const { algorithm } = catalogueCases.find((entry) => entry.id === id)!
      expect(` ${algorithm} `, id).toContain(` ${row.trigger.moves} `)
    }
    expect(TRIGGER_ROWS.every((row) => row.cases.length > 0)).toBe(true)
  })
})
