import { Alg } from 'cubing/alg'
import type { KPattern, KPuzzle } from 'cubing/kpuzzle'
import { faceTurnsOnly } from '../../../domain/faceTurnsOnly'
import { expandSliceMove, inverseMove, isRotationMove, isSliceMove } from '../../../domain/moveFrame'
import { reorientToSolvedCenters } from '../../../domain/lastLayer'
import type { AlgorithmRecord } from '../../../domain/models'
import { casePattern, goalFor, patternMeetsGoal, tokens } from '../cases/caseState'
import { GRIPS, STRAIGHT, afterRotation, throughGrip, type Grip } from './grips'

/** A place on the way through the algorithm. A half turn has one place on the way for each direction. */
type Place = { step: number; path: string[]; state: KPattern; frame: string }

const SHORTEST_ANSWER = 3
const SURE_AFTER = 4

const settled = (pattern: KPattern) => reorientToSolvedCenters(pattern) ?? pattern
const undone = (moves: string[]) => [...moves].reverse().map(inverseMove)
const turnsIn = (moves: string[]) => moves.reduce((sum, move) => sum + (isRotationMove(move) ? 0 : move.includes('2') ? 2 : 1), 0)
const startsWith = (moves: string[], start: string[]) => start.every((move, index) => moves[index] === move)

function placesOf(start: KPattern, algorithm: string): Place[] {
  const steps = tokens(algorithm).map((token) => token.replace("2'", '2'))
  const place = (step: number, path: string[]): Place => ({ step, path, state: settled(start.applyAlg(new Alg(path.join(' ')))), frame: faceTurnsOnly(path.join(' ')).rotation })
  const places = [place(0, [])]
  steps.forEach((token, index) => {
    const before = steps.slice(0, index)
    if (token.endsWith('2') && !isRotationMove(token)) places.push(place(index + 0.5, [...before, token.slice(0, -1)]), place(index + 0.5, [...before, `${token.slice(0, -1)}'`]))
    places.push(place(index + 1, [...before, token]))
  })
  return places
}

/**
 * One case on the screen, moved by the turns of a real cube whose own state never matters.
 *
 * Turns are compared with the algorithm by position, as Cubedex does, so wide turns, slices and
 * rotations show on the screen the way the hands made them. A cube reports none of those.
 */
export class RemoteCase {
  readonly steps: string[]
  readonly start: KPattern
  /** What the cube on the screen has done since the case began. */
  shown: string[] = []
  turns = 0
  solved = false

  private readonly places: Place[]
  private at: Place
  private loose: string[] = []
  private waiting: string[] = []
  private readonly reported: string[] = []
  private readonly states: KPattern[]

  constructor(private readonly puzzle: KPuzzle, readonly record: AlgorithmRecord, public grip: Grip = STRAIGHT, private readonly gripIsSure = false, private readonly likely: Grip[] = []) {
    this.start = casePattern(puzzle, record)
    this.places = placesOf(this.start, record.algorithm)
    this.at = this.places[0]
    this.steps = this.places[this.places.length - 1].path
    this.states = GRIPS.map(() => this.start)
  }

  /** How many steps of the algorithm are done. */
  get done() { return Math.floor(this.at.step) }

  /** Where the cube on the screen is, for the hold the case is followed in. */
  get position() { return settled(this.states[GRIPS.indexOf(this.grip)]) }

  /** The turns that lead back to the algorithm, as the hands make them. */
  get wayBack() { return undone([...this.loose, ...this.waiting]) }

  /** One half of a slice has arrived and the screen waits for the other. */
  get isHalfway() { return this.waiting.length > 0 }

  /** The turns since the case began, for a cube on the screen that is leaned by the real one: no rotation is part of them. */
  get turned() { return this.reported.map((move) => throughGrip(move, this.grip)) }

  /** Some cases are solved from more than one side by the same turns, so they say nothing about the hold. */
  get showsHold() { return GRIPS.filter((grip) => this.isSolvedIn(grip)).length === 1 }

  /** The other way to hold the cube that would have solved the case, when this way did not. */
  otherGrip?: Grip

  /** How the cube is most likely held once the case is done. Not sure after an algorithm that turns the cube, or another than the one written. */
  get gripAfter(): { grip: Grip; isSure: boolean } {
    const last = this.places[this.places.length - 1]
    const isWritten = !this.loose.length && this.at.state.isIdentical(last.state)
    return { grip: isWritten ? afterRotation(this.grip, last.frame) : this.grip, isSure: isWritten && !last.frame }
  }

  turn(move: string) {
    this.reported.push(move)
    this.turns += 1
    GRIPS.forEach((grip, index) => { this.states[index] = this.states[index].applyMove(throughGrip(move, grip)) })
    this.follow(move)
    if (this.isSolvedIn(this.grip)) this.solved = true
    else this.tryOtherGrips()
    return this.solved
  }

  /** The case is solved and the hands go on, in the hold it has shown. */
  goOn(move: string) {
    const held = GRIPS.indexOf(this.grip)
    const turned = throughGrip(move, this.grip)
    this.reported.push(move)
    this.turns += 1
    this.states[held] = this.states[held].applyMove(turned)
    this.shown.push(turned)
  }

  private isSolvedIn(grip: Grip) {
    return patternMeetsGoal(this.puzzle, this.states[GRIPS.indexOf(grip)], goalFor(this.record))
  }

  private tryOtherGrips() {
    if (this.turns < SHORTEST_ANSWER) return
    const others = GRIPS.filter((grip) => grip !== this.grip)
    const solving = others.find((grip) => this.isSolvedIn(grip))
    if (solving) {
      const isLikely = others.find((grip) => this.likely.includes(grip) && this.isSolvedIn(grip))
      if (this.gripIsSure && !isLikely) {
        this.otherGrip = solving
        return
      }
      this.hold(isLikely ?? solving)
      this.solved = true
      return
    }
    if (!this.loose.length || this.turns < SURE_AFTER) return
    const matching = others.filter((grip) => !this.gripIsSure || this.likely.includes(grip)).filter((grip) => {
      const state = this.states[GRIPS.indexOf(grip)]
      return this.places.some((place) => turnsIn(place.path) >= SURE_AFTER && place.state.isIdentical(state))
    })
    if (matching.length === 1) this.hold(matching[0])
  }

  /** The same turns again, from another way to hold the cube. */
  private hold(grip: Grip) {
    this.grip = grip
    this.at = this.places[0]
    this.shown = []
    this.loose = []
    this.waiting = []
    const turns = [...this.reported]
    let state = this.start
    for (const move of turns) {
      state = state.applyMove(throughGrip(move, grip))
      this.follow(move, state)
    }
  }

  private follow(move: string, state = this.states[GRIPS.indexOf(this.grip)]) {
    const turned = throughGrip(move, afterRotation(this.grip, this.at.frame))
    const reached = this.reach(state)
    if (reached) {
      if (!this.loose.length) this.shown.push(...this.between(this.at, reached))
      else if (reached.frame === this.at.frame) this.shown.push(...this.waiting, turned)
      else this.shown = [...reached.path]
      this.at = reached
      this.loose = []
      this.waiting = []
      return
    }
    if (!this.loose.length && this.isPartOfSlice([...this.waiting, turned])) {
      this.waiting.push(turned)
      return
    }
    this.shown.push(...this.waiting, turned)
    this.loose.push(...this.waiting, turned)
    this.waiting = []
  }

  /** The nearest place with this position. A rotation changes no position, so it is taken only together with the turn after it. */
  private reach(state: KPattern) {
    const found = this.places.filter((place) => place.state.isIdentical(state))
    if (found.length < 2) return found[0]
    const distance = (place: Place) => Math.abs(place.step - this.at.step) + (place.step < this.at.step ? 0.1 : 0)
    return found.sort((a, b) => distance(a) - distance(b) || a.step - b.step)[0]
  }

  private between(from: Place, to: Place) {
    if (startsWith(to.path, from.path)) return to.path.slice(from.path.length)
    if (startsWith(from.path, to.path)) return undone(from.path.slice(to.path.length))
    const half = from.path[from.path.length - 1]
    const isRest = to.step === from.step + 0.5 || to.step === from.step - 0.5
    if (isRest && to.step > from.step) return [half]
    let same = 0
    while (from.path[same] && from.path[same] === to.path[same]) same += 1
    return [...undone(from.path.slice(same)), ...to.path.slice(same)]
  }

  /** The two halves of a slice arrive one after the other. The cube on the screen waits for both. */
  private isPartOfSlice(moves: string[]) {
    const near = [Math.floor(this.at.step), Math.ceil(this.at.step) - 1].map((index) => this.nextTurn(index)).filter((token) => token && isSliceMove(token))
    return near.some((token) => {
      const sides = expandSliceMove(token[0])[0].map((half) => half[0])
      return moves.length < 4 && moves.every((move) => sides.includes(move[0]))
    })
  }

  private nextTurn(index: number) {
    let next = index
    while (this.steps[next] && isRotationMove(this.steps[next])) next += 1
    return this.steps[next]
  }
}
