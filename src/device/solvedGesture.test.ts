import { describe, expect, it } from 'vitest'
import { SolvedGesture } from './solvedGesture'

const feel = (moves: string[], state: 'free' | 'scrambling' | 'solving', gap = 200) => {
  const gesture = new SolvedGesture()
  return moves.map((move, index) => gesture.feel(move, state, 1000 + index * gap)).filter(Boolean)
}

describe('four turns of one side', () => {
  it('count in either direction, and only when they are clean and in a row', () => {
    expect(feel(['D', 'D', 'D', 'D'], 'free')).toEqual(['D'])
    expect(feel(["D'", "D'", "D'", "D'"], 'free')).toEqual(['D'])
    expect(feel(['D', 'D', "D'", 'D', 'D'], 'free')).toEqual([])
    expect(feel(['D', 'D', 'R', 'D', 'D'], 'free')).toEqual([])
    expect(feel(['D', 'D', 'D', 'D'], 'free', 2000)).toEqual([])
  })

  it('need eight once a scramble is under way, and never count in a solve', () => {
    expect(feel(Array(7).fill('D'), 'scrambling')).toEqual([])
    expect(feel(Array(8).fill('D'), 'scrambling')).toEqual(['D'])
    expect(feel(Array(20).fill('D'), 'solving')).toEqual([])
  })
})
