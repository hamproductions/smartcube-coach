import { generateScramble } from '../domain/scramble'

const KEY = 'scramble.kept'
const WHOLE = /^([URFDLB][2']? ?){15,}$/

/** One scramble is made ahead for the next visit, so opening the app never waits for one. Used once. */
export function takeKeptScramble() {
  try {
    const kept = localStorage.getItem(KEY)
    localStorage.removeItem(KEY)
    return kept && WHOLE.test(kept) ? kept : undefined
  } catch { return undefined }
}

export async function keepScramble() {
  const next = await generateScramble()
  try { localStorage.setItem(KEY, next) } catch { /* The next visit makes its own. */ }
}
