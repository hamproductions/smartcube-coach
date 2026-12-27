import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, expect, it } from 'vitest'
import type { KPattern } from 'cubing/kpuzzle'
import { patternToFacelets, solvedPattern } from '../domain/cubedex/cubeUtils'
import { CubeMemory, turnsBetween } from './cubeMemory'
import type { CubeEvent } from './inputSource'

const captures = join(__dirname, '../../node_modules/smartcube-web-bluetooth/captures')
const move = (name: string) => ({ type: 'MOVE', move: name, timestamp: 0 }) as unknown as CubeEvent
const report = (pattern: KPattern) => ({ type: 'FACELETS', facelets: patternToFacelets(pattern), timestamp: 0 }) as unknown as CubeEvent

beforeEach(() => localStorage.clear())

it('finds the turns between two states', async () => {
  const from = (await solvedPattern()).applyAlg("R U2 F' L D B")
  const to = from.applyAlg("U R' F2 D L2 B' U")
  expect(from.applyAlg((await turnsBetween(from, to)).join(' ')).isIdentical(to)).toBe(true)
  expect(await turnsBetween(from, from)).toEqual([])
})

it('catches up with turns made while the cube was away, even when the app and the cube disagree about solved', async () => {
  let device = (await solvedPattern()).applyAlg("F R' U")
  let app: KPattern = await solvedPattern()
  const memory = new CubeMemory(() => app)
  memory.begin('GANi4_0001')
  await memory.follow(report(device))
  for (const name of ['R', "U'", 'F']) {
    device = device.applyMove(name)
    app = app.applyMove(name)
    await memory.follow(move(name))
  }
  await memory.follow(report(device))
  for (const name of ['L', 'D']) {
    device = device.applyMove(name)
    app = app.applyMove(name)
    await memory.follow(move(name))
  }
  await memory.follow({ type: 'DISCONNECT', timestamp: 0 })
  const heard = ["B'"]
  const reported = device.applyAlg("R2 D' L").applyAlg(heard.join(' '))
  const now = await new CubeMemory(() => null).whereNow('GANi4_0001', patternToFacelets(reported), heard)
  expect(now!.isIdentical(app.applyAlg("R2 D' L"))).toBe(true)
  expect(await memory.whereNow('GANi4_0002', patternToFacelets(reported), heard)).toBeUndefined()
})

it('does not trust a cube whose report disagrees with its own turns', async () => {
  const solved = await solvedPattern()
  const memory = new CubeMemory(() => solved)
  memory.begin('Liar')
  await memory.follow(report(solved))
  await memory.follow(move('R'))
  await memory.follow(report(solved))
  await memory.follow({ type: 'DISCONNECT', timestamp: 0 })
  expect(memory.knows('Liar')).toBe(false)
})

it('trusts real recorded cubes and stays right through them', async () => {
  const outcome: Record<string, [number, number]> = {}
  for (const file of readdirSync(captures).filter((name) => name.endsWith('.json'))) {
    const { events } = JSON.parse(readFileSync(join(captures, file), 'utf8')) as { events: Array<{ event: CubeEvent }> }
    let app = await solvedPattern()
    const memory = new CubeMemory(() => app)
    memory.begin(file)
    let reports = 0
    let agreed = 0
    for (const { event } of events) {
      if (event.type === 'MOVE') app = app.applyMove(event.move)
      await memory.follow(event)
      if (event.type !== 'FACELETS') continue
      reports += 1
      if (memory.isTrusted) agreed += 1
    }
    outcome[file.slice(8, 24)] = [agreed, reports]
  }
  expect(outcome['GANi4_A26E_gan-g']).toEqual([10, 11])
  for (const [agreed, reports] of Object.values(outcome)) expect(agreed).toBe(reports - 1)
}, 30_000)
