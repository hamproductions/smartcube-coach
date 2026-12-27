import { applyRotationToMove } from '../../../domain/moveFrame'

const FACES = 'URFDLB'

/** For each side of the cube as reported, the side it is in the solver's hands. */
export type Grip = string

export const STRAIGHT: Grip = FACES

export const throughGrip = (move: string, grip: Grip) => grip[FACES.indexOf(move[0])] + move.slice(1)

export const after = (first: Grip, second: Grip) => [...first].map((face) => second[FACES.indexOf(face)]).join('')

export const undo = (grip: Grip) => [...FACES].map((face) => FACES[grip.indexOf(face)]).join('')

/** The hands after the whole cube was turned: `frame` is the rotation `faceTurnsOnly` folds away. */
export function afterRotation(grip: Grip, frame: string): Grip {
  const fold = [...FACES].map((face) => applyRotationToMove(face, frame.split(' ').reverse().join(' '))).join('')
  return after(grip, undo(fold))
}

export const GRIPS: Grip[] = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((tilt) => ['', 'y', 'y2', "y'"].map((turn) => afterRotation(STRAIGHT, `${tilt} ${turn}`.trim())))
