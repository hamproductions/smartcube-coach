import { Alg } from 'cubing/alg'
import type { KPattern } from 'cubing/kpuzzle'
import { beforeAll, describe, expect, it } from 'vitest'
import { caseRecords } from '../coaching/run/caseRecords'
import { CASE_SETS, cubedexRecords, isCubedexExtraSet } from '../components/train/cases/catalogue'
import { trainerById } from '../components/train/trainers'
import { collCases, ollCases, pllCases } from '../domain/algorithmCatalogue'
import { patternToFacelets, solvedPattern } from '../domain/cubedex/cubeUtils'
import { heldSetup } from '../domain/heldSetup'
import type { SolveRecord } from '../domain/models'
import { averageOf } from '../domain/statistics'
import { chunks } from '../domain/triggers'
import { sheetById } from '../sheets/sheets'
import { GUIDES } from './guides'
import type { Guide, GuideBlock, Played } from './types'
import { WORDS } from './words'

const SLOTS = { FR: [4, 8], FL: [5, 9], BL: [6, 11], BR: [7, 10] } as const
type Slot = keyof typeof SLOTS
const CROSS = [4, 5, 6, 7]
const EDGE = { UF: 0, UR: 1, UB: 2, UL: 3 }
const FACES = ['U', 'R', 'F', 'D', 'L', 'B']
const EVERY_TURN = FACES.flatMap((face) => [face, `${face}'`, `${face}2`])
const TOPS = ['', 'U', 'U2', "U'"]
const ROTATIONS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((tip) => ['', 'y', 'y2', "y'"].map((spin) => `${tip} ${spin}`.trim()))

let solved: KPattern
let held: KPattern[]
beforeAll(async () => {
  solved = await solvedPattern()
  held = ROTATIONS.map((rotation) => solved.applyAlg(rotation))
})

const turns = (moves: string) => moves.split(' ').filter(Boolean)
const first = (moves: string, count: number) => turns(moves).slice(0, count).join(' ')
const from = (played: Played, moves = played.moves) => solved.applyAlg(played.setup).applyAlg(moves)

const edgeAt = (pattern: KPattern, piece: number) => { const at = pattern.patternData.EDGES.pieces.indexOf(piece); return [at, pattern.patternData.EDGES.orientation[at]] }
const cornerAt = (pattern: KPattern, piece: number) => { const at = pattern.patternData.CORNERS.pieces.indexOf(piece); return [at, pattern.patternData.CORNERS.orientation[at]] }
const pairAt = (pattern: KPattern, slot: Slot) => [...cornerAt(pattern, SLOTS[slot][0]), ...edgeAt(pattern, SLOTS[slot][1])].join()

const hasCross = (pattern: KPattern) => CROSS.every((piece) => edgeAt(pattern, piece).join() === `${piece},0`)
const hasPair = (pattern: KPattern, slot: Slot) => pairAt(pattern, slot) === pairAt(solved, slot)
const pairs = (pattern: KPattern) => (Object.keys(SLOTS) as Slot[]).filter((slot) => hasPair(pattern, slot))
/** The corner and edge touch the way they do when solved, wherever they are. */
const isJoined = (pattern: KPattern, slot: Slot) => held.some((view) => pairAt(view, slot) === pairAt(pattern, slot))
const yellowEdges = (pattern: KPattern) => [0, 1, 2, 3].filter((spot) => pattern.patternData.EDGES.pieces[spot] < 4 && pattern.patternData.EDGES.orientation[spot] === 0).length
const isSolved = (pattern: KPattern) => pattern.experimentalIsSolved({ ignorePuzzleOrientation: true, ignoreCenterOrientation: true })
const topIsYellow = (pattern: KPattern) => yellowEdges(pattern) === 4 && [0, 1, 2, 3].every((spot) => pattern.patternData.CORNERS.orientation[spot] === 0)

const reaches = (start: KPattern, depth: number, done: (pattern: KPattern) => boolean): boolean => {
  if (done(start)) return true
  return depth > 0 && EVERY_TURN.some((turn) => reaches(start.applyMove(turn), depth - 1, done))
}

const flips = (moves: string) => {
  const data = solved.applyAlg(moves).patternData.EDGES
  return data.orientation.flatMap((turned, spot) => (turned ? [data.pieces[spot]] : [])).sort((left, right) => left - right)
}

type Compared = { before: Played; after: Played }
type Claim = (block: Played & Compared) => void

/** What each note says, checked on a cube. Keyed by guide, in the order the guide plays them. */
const CLAIMS: Record<string, Claim[]> = {
  'plan-the-cross': [(block) => {
    expect(hasCross(from(block, ''))).toBe(false)
    expect(hasCross(from(block))).toBe(true)
    expect(turns(block.moves)).toHaveLength(5)
  }],
  'first-pair-in-the-cross': [(block) => {
    const waiting = pairAt(from(block, ''), 'FR')
    for (let count = 0; count <= 5; count += 1) expect(pairAt(from(block, first(block.moves, count)), 'FR')).toBe(waiting)
    expect(cornerAt(from(block, ''), SLOTS.FR[0])[0]).toBe(2)
    expect(edgeAt(from(block, ''), SLOTS.FR[1])[0]).toBe(EDGE.UL)
    expect(hasCross(from(block, first(block.moves, 4)))).toBe(false)
    expect(hasCross(from(block, first(block.moves, 5)))).toBe(true)
    expect(hasCross(from(block)) && hasPair(from(block), 'FR')).toBe(true)
  }],
  'extended-cross': [({ before, after }) => {
    expect(before.setup).toBe(after.setup)
    expect(reaches(from(before, ''), 2, hasCross)).toBe(false)
    expect(hasCross(from(before, first(before.moves, 3)))).toBe(true)
    expect(hasPair(from(before, first(before.moves, 3)), 'FR')).toBe(false)
    expect(turns(before.moves)).toHaveLength(3 + 8)
    expect(turns(after.moves)).toHaveLength(4)
    for (const played of [before, after]) expect(hasCross(from(played)) && hasPair(from(played), 'FR')).toBe(true)
  }],
  'order-of-pairs': [(block) => {
    expect(pairs(from(block, ''))).toEqual(['FL', 'BR'])
    expect(pairs(from(block, first(block.moves, 4)))).toEqual(['FL', 'BL', 'BR'])
    expect(pairs(from(block))).toHaveLength(4)
    expect(hasCross(from(block))).toBe(true)
  }],
  'no-cube-turns': [({ before, after }) => {
    expect(before.setup).toBe(after.setup)
    expect(pairs(from(after, ''))).toEqual(['FR', 'FL', 'BR'])
    for (const played of [before, after]) expect(isSolved(from(played))).toBe(true)
    expect(from(before).patternData.CENTERS.pieces).not.toEqual(solved.patternData.CENTERS.pieces)
    expect(from(after).patternData.CENTERS.pieces).toEqual(solved.patternData.CENTERS.pieces)
  }],
  'stuck-edge': [({ before, after }) => {
    expect(before.setup).toBe(after.setup)
    expect(edgeAt(from(after, ''), SLOTS.FR[1])[0]).toBe(SLOTS.BR[1])
    expect(edgeAt(from(before, first(before.moves, 3)), SLOTS.FR[1])[0]).toBeLessThan(4)
    expect([turns(before.moves).length, turns(after.moves).length]).toEqual([11, 6])
    for (const played of [before, after]) {
      expect(hasCross(from(played))).toBe(true)
      expect(pairs(from(played))).toEqual(expect.arrayContaining(['FR', 'FL', 'BL']))
    }
  }],
  'keep-the-next-pair': [({ before, after }) => {
    expect(before.setup).toBe(after.setup)
    expect(isJoined(from(before, ''), 'FR') && isJoined(from(before, ''), 'FL')).toBe(true)
    for (const played of [before, after]) expect(hasCross(from(played)) && hasPair(from(played), 'FR')).toBe(true)
    expect(isJoined(from(before), 'FL')).toBe(false)
    expect(isJoined(from(after), 'FL')).toBe(true)
    expect(TOPS.some((top) => hasPair(from(after).applyAlg(top).applyAlg("L' U L"), 'FL') || hasPair(from(after).applyAlg(top).applyAlg("L' U' L"), 'FL'))).toBe(true)
  }],
  'edges-on-the-last-pair': [({ before, after }) => {
    expect(before.setup).toBe(after.setup)
    const start = from(before, '').patternData.EDGES
    expect([start.orientation[EDGE.UF], start.orientation[SLOTS.FR[1]]]).toEqual([1, 1])
    for (const played of [before, after]) expect(hasCross(from(played)) && pairs(from(played)).length === 4).toBe(true)
    expect([yellowEdges(from(before)), yellowEdges(from(after))]).toEqual([2, 4])
  }],
  'where-eyes-go': [(block) => {
    expect(isJoined(from(block, ''), 'BL')).toBe(true)
    expect(isJoined(from(block, first(block.moves, 4)), 'BL')).toBe(true)
    expect(pairs(from(block, first(block.moves, 4)))).toEqual(['FR', 'FL', 'BR'])
    expect(pairs(from(block))).toHaveLength(4)
    expect(hasCross(from(block))).toBe(true)
  }],
  'follow-a-piece': [(block) => {
    const start = from(block, '').patternData.EDGES.pieces
    expect(edgeAt(from(block), start[EDGE.UR])).toEqual([EDGE.UR, 0])
    expect(edgeAt(from(block, first(block.moves, 1)), start[EDGE.UR])[0]).not.toBe(EDGE.UR)
    expect(edgeAt(from(block), start[EDGE.UB])[0]).toBe(EDGE.UL)
  }],
  'see-oll-early': [(block) => {
    const landed = from(block, first(block.moves, 3))
    expect(pairs(from(block, ''))).toHaveLength(3)
    expect(pairs(landed)).toHaveLength(4)
    const shape = ollCases.find((entry) => entry.name.endsWith('T Shape'))!
    expect(turns(block.moves).slice(3).join(' ')).toBe(shape.algorithm)
    expect(topIsYellow(landed)).toBe(false)
    expect(topIsYellow(from(block))).toBe(true)
  }],
  'last-turn': [(block) => {
    const algorithm = pllCases.find((entry) => entry.name === 'T Perm')!.algorithm
    expect(block.moves).toBe(`${algorithm} U`)
    const facelets = patternToFacelets(from(block, ''))
    expect(facelets[18]).toBe(facelets[19])
    expect(facelets[18]).not.toBe('F')
    const moved = solved.applyAlg(algorithm).patternData
    expect([moved.CORNERS.pieces[3], moved.EDGES.pieces[EDGE.UF]]).toEqual([3, EDGE.UF])
    expect(isSolved(from(block, algorithm))).toBe(false)
    expect(isSolved(from(block))).toBe(true)
  }],
  'top-layer-both-hands': [(block) => {
    expect(turns(block.moves).filter((turn) => turn.startsWith('U'))).toEqual(['U', "U'"])
    expect(isSolved(from(block))).toBe(true)
  }],
  chunks: [(block) => {
    expect(chunks(block.moves).map((chunk) => chunk.trigger?.id)).toEqual(['sexy', 'sledge'])
    expect(turns(block.moves)).toHaveLength(8)
    expect(isSolved(from(block))).toBe(true)
  }]
}

const playedIn = (block: GuideBlock): Played[] => (block.kind === 'play' ? [block] : block.kind === 'compare' ? [block.before, block.after] : [])
const wordsOf = (block: GuideBlock): string[] => {
  const heading = 'heading' in block && block.heading ? [block.heading] : []
  if (block.kind === 'text' || block.kind === 'rule') return [...heading, block.text]
  if (block.kind === 'steps') return [...heading, ...block.steps]
  if (block.kind === 'cases') return [...heading, ...block.cases.flatMap((entry) => entry.note ?? [])]
  if (block.kind === 'play') return [...heading, block.note]
  return [...heading, block.before.title, block.before.note, block.after.title, block.after.note]
}
const sentences = (guide: Guide) => [guide.title, guide.line, ...guide.blocks.flatMap(wordsOf)]
const idsIn = (guide: Guide) => [
  ...guide.blocks.flatMap((block) => (block.kind === 'cases' ? block.cases.map((entry) => entry.id) : [])),
  ...(guide.drills ?? []).flatMap((drill) => (drill.preset && 'ids' in drill.preset ? drill.preset.ids : []))
]
const guideIds = new Set(GUIDES.map((guide) => guide.id))
const guideText = (id: string) => sentences(GUIDES.find((guide) => guide.id === id)!).join(' ')

const LOUD = /\b[A-Z]{3,}\b/g
const SPOKEN = new Set(['OLL', 'PLL', 'COLL', 'ZBLL', 'ZBLS', 'OLLCP', 'DNF', 'DNFs', 'GAN', 'MAC', 'CFOP', 'AUF', 'TPS'])

function plain(text: string) {
  expect(text).not.toMatch(/[\u2013\u2014\u00b7]/)
  expect(text).not.toMatch(/\b(OLL|F2L|PLL|COLL|ZBLL|ZBLS|OLLCP|WV|case|Case) #?\d+\b/)
  expect((text.match(LOUD) ?? []).filter((word) => !SPOKEN.has(word)), text).toEqual([])
}

describe('guides', () => {
  it('cover every topic, each under its own name', () => {
    expect(guideIds.size).toBe(GUIDES.length)
    expect(new Set(GUIDES.map((guide) => guide.topic)).size).toBe(7)
    expect(GUIDES.length).toBeGreaterThanOrEqual(20)
  })

  it.each(GUIDES.map((guide) => [guide.id, guide] as const))('%s reads plainly and links to things that exist', (_, guide) => {
    sentences(guide).forEach(plain)
    const count = guide.blocks.flatMap(wordsOf).join(' ').split(/\s+/).length
    expect(count).toBeGreaterThanOrEqual(120)
    expect(count).toBeLessThanOrEqual(350)
    expect(guide.blocks.filter((block) => block.kind === 'rule')).toHaveLength(1)
    expect(guide.sources.length).toBeGreaterThan(0)
    for (const source of guide.sources) expect(new URL(source.url).protocol).toBe('https:')
    for (const sheet of guide.sheets ?? []) expect(sheetById(sheet), sheet).toBeDefined()
    for (const drill of guide.drills ?? []) expect(trainerById(drill.trainer), drill.trainer).toBeDefined()
    for (const related of guide.related ?? []) expect(guideIds.has(related) && related !== guide.id, related).toBe(true)
    const ids = idsIn(guide)
    const records = caseRecords(ids, [])
    for (const id of ids) expect(records.has(id), id).toBe(true)
  })

  it.each(GUIDES.map((guide) => [guide.id, guide.blocks.filter((block) => playedIn(block).length)] as const).filter(([, blocks]) => blocks.length))('%s does on a cube what its notes say', (id, blocks) => {
    expect(CLAIMS[id], 'a played run needs its claim checked').toHaveLength(blocks.length)
    blocks.forEach((block, index) => {
      for (const { setup, moves } of playedIn(block)) {
        for (const run of [setup, moves]) expect(new Alg(run).toString()).toBe(run)
        expect(heldSetup(setup)).toBe(setup)
      }
      CLAIMS[id][index](block as unknown as Played & Compared)
    })
  })

  it('checks no guide that is gone', () => {
    for (const id of Object.keys(CLAIMS)) expect(guideIds.has(id), id).toBe(true)
  })
})

describe('facts the guides state in words', () => {
  it('plain inserts flip no edge and a sledgehammer flips the front one and the one in the slot', () => {
    for (const insert of ["R U R'", "R U' R'", "U R U' R'", "R U2 R'", "L' U' L", "L' U L"]) expect(flips(insert), insert).toEqual([])
    expect(flips("R' F R F'")).toEqual([EDGE.UF, SLOTS.FR[1]])
  })

  it('a finished top is one in 27 with the cross and one in 216 without, and the cross comes one time in eight', () => {
    const tops = (sides: number, pieces: number) => Array.from({ length: sides ** pieces }, (_, code) => Array.from({ length: pieces }, (_, at) => Math.floor(code / sides ** at) % sides)).filter((turned) => turned.reduce((sum, value) => sum + value, 0) % sides === 0)
    expect(tops(2, 4)).toHaveLength(8)
    expect(tops(3, 4)).toHaveLength(27)
    expect(tops(2, 4).length * tops(3, 4).length).toBe(216)
  })

  it('stuck edge solutions keep the cross and every other pair', () => {
    const records = caseRecords([1, 2, 3, 4, 5, 6].map((entry) => `f2l-stuck-edge-${entry}`), [])
    expect(records.size).toBe(6)
    for (const record of records.values()) {
      const start = solved.applyAlg(heldSetup(record.setup))
      const open = (Object.keys(SLOTS) as Slot[]).filter((slot) => !hasPair(start, slot))
      expect(hasCross(start), record.id).toBe(true)
      expect(open, record.id).toHaveLength(2)
      expect(open.some((slot) => open.some((other) => other !== slot && edgeAt(start, SLOTS[slot][1])[0] === SLOTS[other][1])), record.id).toBe(true)
    }
  })

  it('the front and right always tell one PLL from another, and the four signs hold', () => {
    const seen = new Map<string, Set<string>>()
    const signs = new Map<string, string[]>()
    for (const entry of pllCases) {
      const start = solved.applyAlg(heldSetup(new Alg(entry.algorithm).invert().toString()))
      const sides = TOPS.map((top) => patternToFacelets(top ? start.applyAlg(top) : start))
      for (const facelets of sides) {
        const strip = [...facelets.slice(18, 21), ...facelets.slice(9, 12)].map((letter) => 'FRBL'.indexOf(letter))
        const view = strip.map((letter) => (letter - strip[0] + 4) % 4).join('')
        seen.set(view, (seen.get(view) ?? new Set()).add(entry.name))
      }
      signs.set(entry.name, sides.map((facelets) => {
        const [left, middle, right] = facelets.slice(18, 21)
        if (left === right) return left === middle ? 'bar' : 'headlights'
        return left === middle || middle === right ? 'block' : 'nothing'
      }).sort())
    }
    expect([...seen.values()].filter((names) => names.size > 1)).toEqual([])
    const only = (sign: string[]) => [...signs].filter(([, found]) => found.join() === sign.join()).map(([name]) => name)
    expect(only(['bar', 'headlights', 'headlights', 'headlights'])).toEqual(['Ua Perm', 'Ub Perm'])
    expect(only(['bar', 'block', 'block', 'block'])).toEqual(['Ja Perm', 'Jb Perm'])
    expect(only(['headlights', 'headlights', 'headlights', 'headlights'])).toEqual(['H Perm', 'Z Perm'])
    expect(only(['nothing', 'nothing', 'nothing', 'nothing'])).toEqual(['E Perm'])
  })

  it('names the chunks of the algorithms it shows', () => {
    const read = (id: string) => chunks([...ollCases, ...pllCases].find((entry) => entry.id === id)!.algorithm).map((chunk) => chunk.trigger?.id ?? chunk.moves.join(' '))
    expect(read('oll-45')).toEqual(['F', 'sexy', "F'"])
    expect(read('oll-27')).toEqual(['insert', 'U', 'insert-two'])
    expect(read('pll-t')[0]).toBe('sexy')
  })

  it('counts sets the way the app holds them', () => {
    const text = guideText('what-to-learn-next')
    const size = (set: string) => { const found = CASE_SETS.find((entry) => entry === set); return found && isCubedexExtraSet(found) ? cubedexRecords(found).length : 0 }
    const counts = { COLL: collCases.length, 'Winter variation': size('WVLS'), ZBLL: size('ZBLL'), OLLCP: size('OLLCP'), ZBLS: size('ZBLS') }
    for (const [name, count] of Object.entries(counts)) expect(text).toContain(`${name}, ${count} cases`)
    expect(text).toContain(`${ollCases.length} top patterns and ${pllCases.length} last steps`)
  })

  it('works out the example average the way the app does', () => {
    const solves = (times: number[], failed = 0) => times.map((time, index) => ({ id: String(index), startedAt: index * 100_000, endedAt: index * 100_000 + time * 1000, penalty: index < failed ? 'dnf' : 'none' }) as SolveRecord)
    const times = [17.2, 18, 18.4, 19.1, 24.6]
    expect(guideText('averages')).toContain('17.2, 18.0, 18.4, 19.1 and 24.6')
    expect(averageOf(solves(times), 5)).toBeCloseTo(18_500)
    expect(averageOf(solves(times, 1), 5)).toBeDefined()
    expect(averageOf(solves(times, 2), 5)).toBeUndefined()
    const trimmed = (count: number) => { const slow = Array.from({ length: count }, () => 10); let failed = 0; while (averageOf(solves(slow, failed + 1), count) !== undefined) failed += 1; return failed }
    expect([12, 50, 100].map(trimmed)).toEqual([1, 3, 5])
  })
})

describe('words', () => {
  it('are short, unique and link to things that exist', () => {
    expect(WORDS.length).toBeGreaterThanOrEqual(50)
    expect(WORDS.length).toBeLessThanOrEqual(70)
    for (const key of ['id', 'word'] as const) expect(new Set(WORDS.map((entry) => entry[key].toLowerCase())).size).toBe(WORDS.length)
    for (const entry of WORDS) {
      plain(entry.meaning)
      expect(entry.meaning.split(/[.:](?:\s|$)/).filter(Boolean).length, entry.word).toBeLessThanOrEqual(3)
      if (entry.guide) expect(guideIds.has(entry.guide), entry.word).toBe(true)
      if (entry.sheet) expect(sheetById(entry.sheet), entry.word).toBeDefined()
    }
  })

  it('say what the named runs really do', () => {
    const undone = (run: string) => new Alg(run).invert().toString().replace(/2'/g, '2')
    const named = (name: string) => [...ollCases, ...pllCases].find((entry) => entry.name.endsWith(name))!.algorithm
    expect(undone("R' F R F'")).toBe("F R' F' R")
    expect(hasPair(solved.applyAlg("R U R' U'"), 'FR')).toBe(false)
    expect(turns(named('27 Sune'))).toHaveLength(7)
    expect(undone(named('27 Sune'))).toBe(named('Anti-Sune'))
    const top = solved.applyAlg(undone(named('27 Sune'))).patternData.CORNERS.orientation
    expect([0, 1, 2, 3].filter((spot) => top[spot] === 0)).toHaveLength(1)
    for (const name of ['Ga Perm', 'Gb Perm', 'Gc Perm', 'Gd Perm']) {
      const { CORNERS, EDGES } = solved.applyAlg(named(name)).patternData
      const spots = [0, 1, 2, 3]
      const away = TOPS.map((turn) => { const base = solved.applyAlg(turn).patternData; return [spots.filter((spot) => CORNERS.pieces[spot] !== base.CORNERS.pieces[spot]).length, spots.filter((spot) => EDGES.pieces[spot] !== base.EDGES.pieces[spot]).length].join() })
      expect(away, name).toContain('3,3')
    }
  })

  it('never send one spelling to two words', () => {
    const spellings = WORDS.flatMap((entry) => [entry.word, ...(entry.also ?? [])]).map((spelling) => spelling.toLowerCase())
    expect(spellings.filter((spelling, index) => spellings.indexOf(spelling) !== index)).toEqual([])
  })
})
