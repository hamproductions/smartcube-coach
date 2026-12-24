import { holdPermutation } from '../domain/cubeHold'
import { remapMoveForPlayer } from '../domain/cubedex/smartcubeParity'

const WIDE: Record<string, { name: string; rotation: string }> = {
  L: { name: 'r', rotation: 'x' },
  B: { name: 'f', rotation: 'z' },
  R: { name: 'l', rotation: "x'" }
}
const EFFORT: Record<string, number> = { R: 0, U: 0, F: 0.7, r: 1.2, f: 1, D: 1, l: 1.4, L: 2.6, B: 4 }
const DOUBLES_ARE_HARD = 'FLB'
const REGRIP = 2.5
const KEPT = 48

type Path = { shown: string[]; rotation: string; effort: number }

const amount = (move: string) => move.slice(1)
const effortOf = (move: string) => EFFORT[move[0]] * (amount(move) === '2' && DOUBLES_ARE_HARD.includes(move[0]) ? 2.2 : 1)
const turnedBy = (rotation: string, suffix: string) => {
  if (suffix === '2') return `${rotation[0]}2`
  return (rotation.endsWith("'") ? 1 : 0) ^ (suffix === "'" ? 1 : 0) ? `${rotation[0]}'` : rotation[0]
}

/** A cube reports a wide turn as the opposite face, so the turns are read back as the wide moves a hand would make. */
export function readableTurns(turns: string[]): { moves: string[]; effort: number } {
  let paths: Path[] = ['', 'x', "x'"].map((rotation) => ({ shown: rotation ? [rotation] : [], rotation, effort: rotation ? REGRIP : 0 }))
  for (const turn of turns) {
    const next: Path[] = []
    for (const path of paths) {
      const held = path.rotation ? remapMoveForPlayer(turn, holdPermutation(path.rotation)) : turn
      next.push({ ...path, shown: [...path.shown, held], effort: path.effort + effortOf(held) })
      const wide = WIDE[held[0]]
      if (!wide) continue
      const rotation = `${path.rotation} ${turnedBy(wide.rotation, amount(held))}`.trim()
      next.push({ shown: [...path.shown, `${wide.name}${amount(held)}`], rotation, effort: path.effort + EFFORT[wide.name] })
    }
    paths = next.sort((left, right) => left.effort - right.effort).slice(0, KEPT)
  }
  return { moves: paths[0].shown, effort: paths[0].effort }
}
