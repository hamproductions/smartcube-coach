import { expect, it } from 'vitest'
import { buildF2lCases } from '../../../domain/f2lCases'
import { f2lCatalogue } from '../../../domain/f2lCatalogue'
import { repositories } from '../../../storage/database'
import { cubedexIds, cubedexRecords } from './catalogue'
import { seedMissing } from './hooks'

it('fills up a set that was only half stored, and keeps what was learned on the stored half', async () => {
  const records = cubedexRecords('ZBLL')
  await Promise.all(records.slice(0, 30).map((record) => repositories.algorithms.put({ ...record, mastery: 0.7 })))

  expect(await seedMissing(cubedexIds('ZBLL'), () => cubedexRecords('ZBLL'))).toBe(true)

  const stored = (await repositories.algorithms.all()).filter((record) => record.set === 'ZBLL')
  expect(stored).toHaveLength(new Set(records.map((record) => record.id)).size)
  expect(stored.filter((record) => record.mastery === 0.7)).toHaveLength(30)
  expect(await seedMissing(cubedexIds('ZBLL'), () => { throw new Error('built again') })).toBe(false)
}, 30_000)

it('keeps what was learned on a case while its set was being built', async () => {
  const [first, ...others] = cubedexRecords('WVLS')
  await seedMissing(cubedexIds('WVLS'), async () => {
    await repositories.algorithms.put({ ...first, mastery: 0.4 })
    return [first, ...others]
  })
  expect(await repositories.algorithms.get(first.id)).toMatchObject({ mastery: 0.4 })
  expect(await repositories.algorithms.get(others[0].id)).toMatchObject({ mastery: 0 })
})

it('builds every pair of the F2L list, so a complete set is never built twice', async () => {
  const built = await buildF2lCases(['FR', 'FL', 'BL', 'BR'])
  expect(built.map((entry) => entry.id).sort()).toEqual(f2lCatalogue.map((entry) => `f2l-${entry.slot.toLowerCase()}-${entry.caseNumber}`).sort())
}, 60_000)
