import { Alg } from 'cubing/alg'
import type { KPattern } from 'cubing/kpuzzle'
import { patternToFacelets } from '../../../domain/cubedex/cubeUtils'
import { heldSetup } from '../../../domain/heldSetup'
import type { AlgorithmRecord } from '../../../domain/models'
import type { AlgorithmGroup, AlgorithmSheetId } from '../../../sheets/algorithmGroups'

export type Answer = {
  id: string
  title: string
  /** Nine top stickers, or the case that stands for the answer. */
  top?: string
  like?: AlgorithmRecord
  next: Question | AlgorithmRecord[]
}
export type Question = { ask: string; answers: Answer[] }

export const isQuestion = (next: Answer['next']): next is Question => !Array.isArray(next)
export const casesUnder = (next: Answer['next']): AlgorithmRecord[] => (isQuestion(next) ? next.answers.flatMap((answer) => casesUnder(answer.next)) : next)

const SIDES = [18, 9, 45, 36]
const EDGE_CELLS = [1, 3, 5, 7]
const CORNER_CELLS = [0, 2, 6, 8]

type Sorted = { id: string; title: string; top?: string }

/** Sorts cases under the answers in the order given, and leaves out answers nobody lands on. */
function split(ask: string, records: AlgorithmRecord[], answers: Sorted[], answerOf: (record: AlgorithmRecord) => string, then?: (answer: Sorted, records: AlgorithmRecord[]) => Answer['next']): Question {
  return {
    ask,
    answers: answers.flatMap((answer) => {
      const own = records.filter((record) => answerOf(record) === answer.id)
      return own.length ? [{ ...answer, like: answer.top ? undefined : own[0], next: then?.(answer, own) ?? own }] : []
    })
  }
}

const EDGES: Sorted[] = [
  { id: 'none', title: 'No edge is yellow', top: '....y....' },
  { id: 'corner', title: 'Two that make a corner', top: '.y.yy....' },
  { id: 'line', title: 'Two in a line', top: '...yyy...' },
  { id: 'all', title: 'All four, a cross', top: '.y.yyy.y.' }
]
const CORNERS: Array<Sorted & { cells: number[] }> = [
  { id: '0', title: 'No corner is yellow', cells: [] },
  { id: '1', title: 'One corner', cells: [8] },
  { id: '2-side', title: 'Two next to each other', cells: [2, 8] },
  { id: '2-apart', title: 'Two across from each other', cells: [0, 8] },
  { id: '4', title: 'All four corners', cells: [0, 2, 6, 8] }
]

function topOf(facelets: string) {
  const edges = EDGE_CELLS.filter((cell) => facelets[cell] === 'U')
  const corners = CORNER_CELLS.filter((cell) => facelets[cell] === 'U')
  const line = edges.length === 2 && edges[0] + edges[1] === 8
  const apart = corners.length === 2 && corners[0] + corners[1] === 8
  return {
    edges: edges.length === 0 ? 'none' : edges.length === 4 ? 'all' : line ? 'line' : 'corner',
    corners: corners.length === 2 ? (apart ? '2-apart' : '2-side') : String(corners.length)
  }
}

function sidesOf(facelets: string) {
  const kinds = SIDES.map((from) => {
    const [left, middle, right] = facelets.slice(from, from + 3)
    if (left === middle && middle === right) return 'bar'
    if (left === right) return 'lights'
    return left === middle || middle === right ? 'block' : 'none'
  })
  const count = (kind: string) => kinds.filter((entry) => entry === kind).length
  return { bar: count('bar'), lights: count('lights'), blocks: count('block') }
}

function ollFlow(records: AlgorithmRecord[], facelets: Map<string, string>): Question {
  const seen = (record: AlgorithmRecord) => topOf(facelets.get(record.id)!)
  return split('Which edges are yellow on top?', records, EDGES, (record) => seen(record).edges, ({ top }, own) =>
    split('And which corners?', own, CORNERS.map(({ id, title, cells }) => ({ id, title, top: [...top!].map((cell, index) => (cells.includes(index) ? 'y' : cell)).join('') })), (record) => seen(record).corners))
}

function pllFlow(records: AlgorithmRecord[], facelets: Map<string, string>): Question {
  const seen = (record: AlgorithmRecord) => sidesOf(facelets.get(record.id)!)
  const first = (record: AlgorithmRecord) => { const { bar, lights } = seen(record); return bar ? 'bar' : lights === 4 ? 'all' : lights ? 'one' : 'none' }
  return split('Look round the four sides. What stands out?', records, [
    { id: 'bar', title: 'One side is a solid bar' },
    { id: 'all', title: 'Headlights on every side' },
    { id: 'one', title: 'Headlights on one side' },
    { id: 'none', title: 'No bar, no headlights' }
  ], first, ({ id }, own) => {
    if (id === 'all') return own
    if (id === 'bar') return split('What do the other three sides show?', own, [
      { id: 'lights', title: 'Headlights' }, { id: 'blocks', title: 'Blocks of two' }, { id: 'none', title: 'Nothing that matches' }
    ], (record) => { const { lights, blocks } = seen(record); return lights ? 'lights' : blocks ? 'blocks' : 'none' })
    return split('How many sides have a block of two?', own, [
      { id: '4', title: 'All four' }, { id: '2', title: 'Two' }, { id: '1', title: 'One' }, { id: '0', title: 'None' }
    ], (record) => String(seen(record).blocks))
  })
}

const byGroup = (ask: string, groups: AlgorithmGroup[]): Question => ({ ask, answers: groups.map(({ id, title, records }) => ({ id, title, like: records[0], next: records })) })

function f2lFlow(groups: AlgorithmGroup[]): Question {
  const top = ['same', 'different', 'cross-up']
  const titles: Record<string, string> = {
    same: 'The same colour on both', different: 'Different colours', 'cross-up': 'The corner shows the cross colour',
    'edge-in': 'Only the corner', 'corner-in': 'Only the edge', 'both-in': 'Neither, both are in the slot', stuck: 'The corner, and the edge is stuck in another slot'
  }
  const renamed = groups.map((group) => ({ ...group, title: titles[group.id] ?? group.title }))
  const onTop = renamed.filter((group) => top.includes(group.id))
  return {
    ask: 'Which of the two pieces is on top?',
    answers: [
      { id: 'both', title: 'Both of them', like: onTop[0].records[0], next: byGroup('What do they show upwards?', onTop) },
      ...byGroup('', renamed.filter((group) => !top.includes(group.id))).answers
    ]
  }
}

/** The questions that lead from a glance to a case. Each case is under exactly one last answer. */
export function flowFor(sheet: AlgorithmSheetId, groups: AlgorithmGroup[], solved: KPattern): Question {
  const records = groups.flatMap((group) => group.records)
  if (sheet === 'f2l') return f2lFlow(groups)
  if (sheet === 'coll') return byGroup('Which shape do the yellow corners make?', groups)
  if (sheet === 'winter') return byGroup('How many of the other three corners are already yellow on top?', groups)
  const facelets = new Map(records.map((record) => [record.id, patternToFacelets(solved.applyAlg(new Alg(heldSetup(record.setup))))]))
  return sheet === 'oll' ? ollFlow(records, facelets) : pllFlow(records, facelets)
}
