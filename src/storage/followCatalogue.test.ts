import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { defaultAlgorithms } from '../domain/training'
import { clearDatabase, repositories } from './database'
import { followCatalogue } from './followCatalogue'

beforeEach(clearDatabase)

it('moves a stored case to the algorithm that took the place of its old one, once, and leaves the solver\'s own choice alone', async () => {
  const [aa, ab] = ['pll-aa', 'pll-ab'].map((id) => defaultAlgorithms.find((record) => record.id === id)!)
  await repositories.algorithms.put({ ...aa, algorithm: "R' F R' B2 R F' R' B2 R2", setup: "R2 B2 R F R' B2 R F' R", mastery: 7 })
  await repositories.algorithms.put({ ...ab, algorithm: "x R2 D2 R U R' D2 R U' R x'" })
  expect(await followCatalogue()).toBe(1)
  expect(await followCatalogue()).toBe(0)
  expect(await repositories.algorithms.get('pll-aa')).toMatchObject({ algorithm: aa.algorithm, setup: aa.setup, mastery: 7 })
  expect((await repositories.algorithms.get('pll-ab'))?.algorithm).toBe("x R2 D2 R U R' D2 R U' R x'")
})
