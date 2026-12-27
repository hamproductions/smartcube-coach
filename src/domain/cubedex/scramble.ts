/**
 * Ported from poliva/cubedex (MIT licensed).
 * Source: src/lib/scramble.ts
 * Copyright (c) 2024 Pau Oliva Fora
 */

import { Alg } from 'cubing/alg'
import { KPattern } from 'cubing/kpuzzle'
import { cube3x3x3 } from 'cubing/puzzles'
import min2phase from './min2phase/min2phase'
import { faceletsToPattern, patternToFacelets } from './cubeUtils'
import { expandNotation } from './notation'

const SOLVED_STATE = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB'

let hasTables = false

/** The solver's tables take a third of a second on a phone, so the app opens first and builds them right after. */
export function readySolver() {
  if (!hasTables) min2phase.initFull()
  hasTables = true
  return min2phase
}

export function fixOrientation(pattern: KPattern) {
  const solvedCenters = JSON.stringify([0, 1, 2, 3, 4, 5])
  if (JSON.stringify(pattern.patternData.CENTERS.pieces) === solvedCenters) {
    return pattern
  }

  for (let xi = 0; xi < 4; xi += 1) {
    for (let yi = 0; yi < 4; yi += 1) {
      if (xi === 0 && yi === 0) {
        continue
      }
      const alg = 'x '.repeat(xi).trim() + (xi && yi ? ' ' : '') + 'y '.repeat(yi).trim()
      const result = pattern.applyAlg(alg)
      if (JSON.stringify(result.patternData.CENTERS.pieces) === solvedCenters) {
        return result
      }
    }
  }

  for (const zAlg of ['z', 'z z', 'z z z']) {
    for (let yi = 0; yi < 4; yi += 1) {
      const alg = zAlg + (yi ? ` ${'y '.repeat(yi).trim()}` : '')
      const result = pattern.applyAlg(alg)
      if (JSON.stringify(result.patternData.CENTERS.pieces) === solvedCenters) {
        return result
      }
    }
  }

  console.warn('fixOrientation: no rotation matches solved-center positions; returning unrotated pattern')
  return pattern
}

/** A random position of the whole cube, and the turns that lead to it. */
export function randomStateScramble() {
  const solver = readySolver()
  return Alg.fromString(expandNotation(solver.solve(solver.randomCube())).replace(/[()]/g, '')).invert().toString().replaceAll("2'", '2')
}

export function patternToPlayerAlg(pattern: KPattern): string {
  const oriented = fixOrientation(pattern)
  const solvedStr = readySolver().solve(patternToFacelets(oriented)).trim()
  if (!solvedStr || solvedStr.startsWith('Error')) {
    return ''
  }

  return Alg.fromString(expandNotation(solvedStr).replace(/[()]/g, '')).invert().toString()
}

export async function getScrambleToSolution(alg: string, state: KPattern) {
  const faceCube = patternToFacelets(fixOrientation(state))
  const solvedCube = readySolver().solve(faceCube)
  const inverseAlg = Alg.fromString(expandNotation(alg).replace(/[()]/g, '')).invert()
  const finalState = Alg.fromString(`${solvedCube} ${inverseAlg.toString()}`).experimentalSimplify({
    cancel: true,
    puzzleLoader: cube3x3x3
  })

  const solvedPattern = await faceletsToPattern(SOLVED_STATE)
  const targetPattern = solvedPattern.applyAlg(finalState)
  const scramble = Alg.fromString(
    readySolver().solve(patternToFacelets(fixOrientation(targetPattern))).toString()
  ).invert()

  return scramble
    .experimentalSimplify({
      cancel: true,
      puzzleLoader: cube3x3x3
    })
    .toString()
    .trim()
}
