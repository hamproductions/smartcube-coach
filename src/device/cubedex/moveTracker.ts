/**
 * Adapted from poliva/cubedex (MIT licensed).
 * Source: src/hooks/useSmartcubeConnection.ts (processResolvedMove)
 * Copyright (c) 2024 Pau Oliva Fora
 *
 * Adapted from a React hook into a plain class operating on this project's
 * CubeEvent shape (src/device/inputSource.ts) instead of smartcube-web-bluetooth's
 * SmartCubeEvent.
 *
 * The original holds every turn for up to 100 ms to pair two halves of a slice. That is left
 * out: the app stores and compares face turns, and CubeRenderer turns both halves of a slice
 * together, so the wait only made every turn late.
 */

import type { KPattern } from 'cubing/kpuzzle'
import type { CubeEvent, CubeMoveEvent } from '../inputSource'
import { patternToFacelets, solvedPattern } from '../../domain/cubedex/cubeUtils'
import { fixOrientation } from '../../domain/cubedex/scramble'

export type ResolvedCubeMove = {
  key: string
  move: string
  rawMoves: CubeMoveEvent[]
  pattern: KPattern
  isBugged: boolean
}

export class CubedexMoveTracker {
  private currentPattern: KPattern | null = null
  private previousFacelets = ''
  private isBugged = false

  /** Called after the tracked cube is put somewhere without a turn, by whoever asked. */
  onReset?: () => void

  private readonly onResolvedMove: (resolved: ResolvedCubeMove) => void | Promise<void>

  constructor(onResolvedMove: (resolved: ResolvedCubeMove) => void | Promise<void>) {
    this.onResolvedMove = onResolvedMove
  }

  get pattern() {
    return this.currentPattern
  }

  async reset() {
    this.currentPattern = await solvedPattern()
    this.previousFacelets = ''
    this.isBugged = false
    this.onReset?.()
  }

  /** The cube was turned while nobody was listening. See `CubeMemory`. */
  adopt(pattern: KPattern) {
    this.currentPattern = pattern
    this.previousFacelets = ''
    this.isBugged = false
    this.onReset?.()
  }

  private async resolveMove(event: CubeMoveEvent) {
    if (!this.currentPattern) {
      const solved = await solvedPattern()
      this.currentPattern ??= solved
    }
    let trackerPattern = this.currentPattern

    // fixOrientation first, exactly as domain/cubedex/scramble.ts does before every
    // other patternToFacelets call: wide and slice notation moves the centers, and
    // patternToFacelets rejects a pattern whose centers are not in the solved frame.
    // A smart cube never sends those, but this app's own OLL/PLL catalogue does when
    // it drives the tracker through the software simulator.
    const currentFacelets = patternToFacelets(fixOrientation(trackerPattern))
    const isBuggedState = currentFacelets === this.previousFacelets && !this.isBugged
    if (isBuggedState) {
      this.isBugged = true
    }
    this.previousFacelets = currentFacelets

    trackerPattern = trackerPattern.applyMove(event.move)
    this.currentPattern = trackerPattern

    await this.onResolvedMove({
      key: `${event.timestamp}:${event.move}`,
      move: event.move,
      rawMoves: [event],
      pattern: trackerPattern,
      isBugged: this.isBugged
    })
  }

  async handleEvent(event: CubeEvent) {
    // FACELETS never seeds the tracked pattern. The app owns its cube state: the pattern
    // starts solved and advances only by applying the moves the cube reports. Seeding it
    // from the device made the app's state jump to whatever the hardware believed, which
    // is the desync this rule exists to prevent. The event still reaches diagnostics.
    if (event.type === 'FACELETS') return

    if (event.type === 'MOVE') await this.resolveMove(event)
  }
}
