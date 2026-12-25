import { Alg } from 'cubing/alg'
import { LAST_SIX } from './caseArt'
import { patternToFacelets, solvedPattern } from './cubedex/cubeUtils'
import { heldSetup } from './heldSetup'

export async function lastSixStickers(setup: string, flipsOnly = false): Promise<string[]> {
  const facelets = patternToFacelets((await solvedPattern()).applyAlg(Alg.fromString(heldSetup(setup))))
  const shown = new Set([...LAST_SIX.top, ...Object.values(LAST_SIX.sides), ...LAST_SIX.bottom])
  return [...facelets].map((letter, index) => {
    if (!shown.has(index)) return '.'
    if (!flipsOnly) return letter
    return letter === 'U' || letter === 'D' ? 'U' : '.'
  })
}
