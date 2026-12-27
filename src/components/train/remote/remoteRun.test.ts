import type { KPuzzle } from 'cubing/kpuzzle'
import { puzzles } from 'cubing/puzzles'
import { beforeAll, describe, expect, it } from 'vitest'
import { faceTurnsOnly } from '../../../domain/faceTurnsOnly'
import { defaultAlgorithms } from '../../../domain/training'
import { GRIPS, STRAIGHT } from './grips'
import { RemoteRun, type TurnOutcome } from './remoteRun'

let puzzle: KPuzzle
beforeAll(async () => { puzzle = await puzzles['3x3x3'].kpuzzle() })

const record = (id: string) => defaultAlgorithms.find((entry) => entry.id === id)!
const quarters = (algorithm: string) => faceTurnsOnly(algorithm.replace(/2'/g, '2')).moves.flatMap((move) => move.endsWith('2') ? [move[0], move[0]] : [move])
const heldAs = (grip: string, move: string) => 'URFDLB'[grip.indexOf(move[0])] + move.slice(1)

class Hands {
  now = 0
  readonly run = new RemoteRun(puzzle)
  grip = STRAIGHT
  turn(move: string, gap = 120): TurnOutcome { this.now += gap; return this.run.turn(heldAs(this.grip, move), this.now) }
  solve(id: string, look = 900) {
    this.run.show(record(id))
    let outcome: TurnOutcome = 'turned'
    for (const [index, move] of quarters(record(id).algorithm).entries()) if (outcome !== 'solved') outcome = this.turn(move, index ? 120 : look)
    return outcome
  }
}

const TURNED = GRIPS.filter((grip) => grip[0] === 'U' && grip !== STRAIGHT)

describe('case after case', () => {
  it('is not sure of the hold after a case that is solved from several sides', () => {
    for (const grip of TURNED) {
      const hands = new Hands()
      hands.grip = grip
      expect(hands.solve('pll-h')).toBe('solved')
      expect(hands.solve('pll-t'), grip).toBe('solved')
    }
  })

  it('keeps going when the hands go back after an algorithm that ends on a rotation', () => {
    const hands = new Hands()
    expect(hands.solve('pll-t')).toBe('solved')
    expect(hands.solve('pll-v')).toBe('solved')
    expect(hands.solve('pll-t')).toBe('solved')
  })

  it('takes a new hold on the second case that is solved from the same other side', () => {
    const hands = new Hands()
    expect(hands.solve('pll-t')).toBe('solved')
    hands.grip = TURNED[0]
    expect(hands.solve('pll-t')).not.toBe('solved')
    expect(hands.solve('pll-ja')).toBe('solved')
    expect(hands.solve('pll-y')).toBe('solved')
  })

  it('leaves the turn that aligns the top out of the next case, and tells next from again', () => {
    const hands = new Hands()
    hands.solve('pll-t')
    hands.run.show(record('pll-y'))
    expect(hands.turn('U')).toBe('trailing')
    expect(hands.turn('U', 600)).toBe('turned')
    expect([hands.turn('D', 600), hands.turn('D'), hands.turn('D'), hands.turn('D')]).toEqual(['turned', 'turned', 'turned', 'next'])
    hands.run.show(record('pll-y'))
    expect(hands.turn('D')).toBe('trailing')
    expect([hands.turn("R'", 600), hands.turn("R'"), hands.turn("R'"), hands.turn("R'")].at(-1)).toBe('again')
  })
})
