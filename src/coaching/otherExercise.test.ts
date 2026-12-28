import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { clearDatabase, repositories } from '../storage/database'
import { openOtherExercise, readOtherExercise } from './otherExercise'

beforeEach(clearDatabase)
const store = (value: unknown) => repositories.settings.put({ key: 'coach.other', value })

it('reads only what it understands, so that a damaged value keeps no page from opening', async () => {
  for (const value of [undefined, null, 5, 'x', [], { first: 5 }, { first: null }, { unknown: { opened: [1], verdict: { outcome: 'helped', at: 1, text: 'x' } } }]) {
    await store(value)
    expect(await readOtherExercise()).toEqual({})
  }
  await store({ cross: { opened: 5, verdict: { outcome: 'helped' } }, first: { opened: [1, 'x'], verdict: { outcome: 'same', at: 2, text: 'said' } } })
  expect(await readOtherExercise()).toEqual({ cross: { opened: [] }, first: { opened: [1], verdict: { outcome: 'same', at: 2, text: 'said' } } })
})

it('forgets what was opened when the habit had another exercise', async () => {
  const [before, after] = [Date.UTC(2026, 11, 1), Date.UTC(2027, 0, 1)]
  await store({ pairs: { opened: [before, after], verdict: { outcome: 'same', at: before, text: 'said' } }, first: { opened: [before] } })
  expect(await readOtherExercise()).toEqual({ pairs: { opened: [after] }, first: { opened: [before] } })
})

it('notes openings one after the other', async () => {
  await store({ first: [1, 2] })
  await Promise.all([openOtherExercise('first', 'cross-goal'), openOtherExercise('pairs', 'f2l-cube'), openOtherExercise('first', 'cross-goal')])
  const { first, pairs } = await readOtherExercise()
  expect([first?.opened.length, pairs?.opened.length]).toEqual([2, 1])
})
