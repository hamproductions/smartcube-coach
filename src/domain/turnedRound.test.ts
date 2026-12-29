import { expect, it } from 'vitest'
import { multiplyQuaternions, type Quaternion } from './gyro'
import { turnedRound } from './turnedRound'

const about = (axis: 'x' | 'y' | 'z', degrees: number): Quaternion => ({ x: 0, y: 0, z: 0, [axis]: Math.sin(degrees * Math.PI / 360), w: Math.cos(degrees * Math.PI / 360) })
const all = (...steps: Quaternion[]) => steps.reduce(multiplyQuaternions)
const start = all(about('x', 40), about('z', 70))

it('sees a quarter turn of the whole cube in either direction, also when the cube leans', () => {
  for (const lean of [0, 20, 45, 60]) for (const degrees of [90, -90]) {
    const seen = turnedRound(start, all(start, about('y', degrees), about('x', lean)), 'U')
    expect(Math.abs(seen - degrees)).toBeLessThan(25)
  }
  expect(Math.abs(turnedRound(start, all(start, about('y', 180)), 'D'))).toBeCloseTo(180)
  expect(turnedRound(start, all(start, about('z', 90)), 'F')).toBeCloseTo(90)
})

it('sees none in leaning, in a look all the way round, or in going to the back one way and home another', () => {
  expect(Math.abs(turnedRound(start, all(start, about('x', 35), about('z', -25)), 'U'))).toBeLessThan(15)
  expect(turnedRound(start, all(start, about('y', 200), about('y', 160)), 'U')).toBeCloseTo(0)
  expect(turnedRound(start, all(start, about('y', 180), about('x', 180), about('z', 180)), 'U')).toBeCloseTo(0)
})
