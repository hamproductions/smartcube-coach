import type { SolveRecord } from '../../../domain/models'

const TURNS = ['R', 'U', "R'", 'F', 'D', "L'"]

/** Solves of 60 quick turns with a stop after every fourth one. */
export function demoSolves(count: number, stopMs: number): SolveRecord[] {
  return Array.from({ length: count }, (_, solve) => {
    let at = 0
    const moveOffsetsMs = Array.from({ length: 60 }, (_, turn) => (at += turn === 0 ? 0 : turn % 4 === 0 ? stopMs : 130))
    const startedAt = 1_000_000 + solve * 60_000
    return { id: `solve-${solve}`, startedAt, endedAt: startedAt + at, penalty: 'none', scramble: '', moves: moveOffsetsMs.map((_, turn) => TURNS[turn % TURNS.length]), moveOffsetsMs } as unknown as SolveRecord
  })
}
