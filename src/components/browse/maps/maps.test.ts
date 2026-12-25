import { describe, expect, it } from 'vitest'
import { artStyleFor } from '../../../domain/caseArt'
import { relativesOf } from '../../../domain/caseRelatives'
import { solvedPattern } from '../../../domain/cubedex/cubeUtils'
import { filmstrip } from '../../../domain/filmstrip'
import { loadAlgorithmSheet, type AlgorithmSheetId } from '../../../sheets/algorithmGroups'
import { casesUnder, flowFor } from './flow'

const SETS: AlgorithmSheetId[] = ['pll', 'oll', 'f2l', 'coll', 'winter']
const recordsOf = async (sheet: AlgorithmSheetId) => (await loadAlgorithmSheet(sheet)).groups.flatMap((group) => group.records)

describe('maps', () => {
  it('leads to every case of every set exactly once', async () => {
    const solved = await solvedPattern()
    for (const sheet of SETS) {
      const { groups } = await loadAlgorithmSheet(sheet)
      const all = groups.flatMap((group) => group.records.map((record) => record.id)).sort()
      const found = flowFor(sheet, groups, solved).answers.flatMap((answer) => casesUnder(answer.next)).map((record) => record.id).sort()
      expect(found, sheet).toEqual(all)
    }
  })

  it('knows the PLL that mirror and undo each other', async () => {
    const relatives = relativesOf(await solvedPattern(), await recordsOf('pll'), 'full')
    expect(relatives.get('pll-aa')).toMatchObject({ mirror: 'pll-ab', backwards: 'pll-ab' })
    expect(relatives.get('pll-ga')).toMatchObject({ mirror: 'pll-gc', backwards: 'pll-gb' })
    expect(relatives.get('pll-ja')).toMatchObject({ mirror: 'pll-jb', backwards: 'pll-ja' })
    expect(relatives.get('pll-t')).toMatchObject({ mirror: 'pll-t', backwards: 'pll-t' })
  })

  it('gives every relative back: a mirror of a mirror is the case itself', async () => {
    const solved = await solvedPattern()
    for (const sheet of ['pll', 'oll', 'coll'] as const) {
      const records = await recordsOf(sheet)
      const relatives = relativesOf(solved, records, artStyleFor(records[0].set)!)
      for (const { id } of records) expect(relatives.get(relatives.get(id)!.mirror!)?.mirror, id).toBe(id)
    }
  })
})

describe('filmstrip', () => {
  it('keeps every turn, and ends with every pair home', async () => {
    for (const sheet of SETS) for (const record of await recordsOf(sheet)) {
      const frames = await filmstrip(record.setup, record.algorithm)
      expect(frames.flatMap((frame) => frame.moves).join(' '), record.id).toBe(record.algorithm.replace(/[()]/g, ' ').replace(/2'/g, '2').split(/\s+/).filter(Boolean).join(' '))
      expect(['Done.', 'The pair is in.'], record.id).toContain(frames.at(-1)!.note)
    }
  }, 60_000)

  it('shows what a PLL moves, so no two start alike and none starts solved', async () => {
    const starts = new Set<string>()
    for (const { id, setup, algorithm } of await recordsOf('pll')) {
      const frames = await filmstrip(setup, algorithm, true)
      expect(frames[0].stickers, id).not.toEqual(frames.at(-1)!.stickers)
      starts.add(frames[0].stickers.join(''))
    }
    expect(starts.size).toBe(21)
  })

  it('says when a pair leaves and when it is back', async () => {
    const { setup, algorithm } = (await recordsOf('pll')).find((record) => record.id === 'pll-t')!
    const frames = await filmstrip(setup, algorithm)
    expect(frames.map((frame) => frame.note)).toEqual(['Every pair is in.', 'Front right comes out.', 'Front left and back right come out.', 'Back right back in.', 'Still out.', 'Done.'])
  })
})
