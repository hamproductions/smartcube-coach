import type { KPattern } from 'cubing/kpuzzle'
import { faceletsToPattern, patternToFacelets, solvedPattern } from '../domain/cubedex/cubeUtils'
import { fixOrientation, patternToPlayerAlg } from '../domain/cubedex/scramble'
import type { CubeEvent } from './inputSource'

type Seen = { cube: string; device: string; tracked: string }

const KEY = 'smartcube-coach:cube-seen'

function read(): Seen | undefined {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? undefined
  } catch {
    return undefined
  }
}

/** The turns that take one state to the other. */
export async function turnsBetween(from: KPattern, to: KPattern): Promise<string[]> {
  if (from.isIdentical(to)) return []
  const back = `${await inverseOf(from)} ${patternToPlayerAlg(to)}`
  return patternToPlayerAlg((await solvedPattern()).applyAlg(back)).split(/\s+/).filter(Boolean)
}

const inverseOf = async (pattern: KPattern) => {
  const { Alg } = await import('cubing/alg')
  return Alg.fromString(patternToPlayerAlg(pattern)).invert().toString()
}

/**
 * Remembers where the cube stood when contact was last good, in the cube's own words and in the app's.
 *
 * The app's state is still built from turns only. The state a cube reports is used for one thing: the
 * difference between its report before and after a gap is the turns nobody heard. A cube has to prove
 * itself first: its report must have agreed with its own turns.
 */
export class CubeMemory {
  private device?: KPattern
  private trusted = false
  private cube = ''

  constructor(private readonly tracked: () => KPattern | null) {}

  begin(cube: string) {
    this.cube = cube
    this.device = undefined
    this.trusted = false
  }

  /** Called for every event in the order it arrives. */
  async follow(event: CubeEvent) {
    if (event.type === 'MOVE') this.device = this.device?.applyMove(event.move)
    if (event.type === 'DISCONNECT') this.keep()
    if (event.type !== 'FACELETS') return
    const expected = this.device
    const app = this.tracked()
    const reported = await faceletsToPattern(event.facelets)
    if (this.device !== expected) return
    this.trusted = expected !== undefined && expected.isIdentical(reported)
    this.device = reported
    this.keep(app)
  }

  private keep(app = this.tracked()) {
    if (!this.trusted || !this.device || !app || !this.cube) return
    const seen: Seen = { cube: this.cube, device: patternToFacelets(this.device), tracked: patternToFacelets(fixOrientation(app)) }
    try { localStorage.setItem(KEY, JSON.stringify(seen)) } catch { return }
  }

  get isTrusted() {
    return this.trusted
  }

  forget() {
    this.trusted = false
    this.device = undefined
    try { localStorage.removeItem(KEY) } catch { return }
  }

  knows(cube: string) {
    return Boolean(cube) && read()?.cube === cube
  }

  /** Where the app should think the cube is, from the first report after a gap and the turns that arrived before it. */
  async whereNow(cube: string, facelets: string, turnsBefore: string[]): Promise<KPattern | undefined> {
    const seen = read()
    if (!seen || seen.cube !== cube) return undefined
    const { Alg } = await import('cubing/alg')
    const reported = (await faceletsToPattern(facelets)).applyAlg(new Alg(turnsBefore.join(' ')).invert())
    const missed = await turnsBetween(await faceletsToPattern(seen.device), reported)
    return (await faceletsToPattern(seen.tracked)).applyAlg(missed.join(' '))
  }
}
