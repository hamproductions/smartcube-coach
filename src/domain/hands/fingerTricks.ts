import { readHands, type FingerName } from './handModel'

export type Hand = 'left' | 'right'
export type Part = 'wrist' | 'thumb' | 'index' | 'middle' | 'ring'
export type Motion = {
  move: string
  /** Nothing for a turn of the whole cube. */
  hand?: Hand
  parts: Part[]
  /** What to say about it, such as "Left index, push". */
  text: string
  /** A new grip to take before this turn, or the grip to start in. */
  grip?: string
}

const THUMB = ['underneath', 'on the front', 'on top']
const gripText = (hand: Hand, wrist: number) => `${hand} thumb ${THUMB[wrist + 1]}`
const sentence = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}`
const inOrder: Part[] = ['thumb', 'index', 'middle', 'ring']
const partOf = (name: FingerName) => name.slice(1).toLowerCase() as Part

function partsOf(move: string, names: FingerName[]): Part[] {
  const found = inOrder.filter((part) => names.some((name) => partOf(name) === part))
  if (/^M/.test(move)) return ['middle']
  if (/^[Ff]/.test(move) && found.includes('thumb')) return ['thumb']
  if (found.length === 2 && !move.includes('2')) return ['index']
  return found
}

/**
 * One good way to turn an algorithm, from trangium's hand model, with two corrections from a written
 * guide (https://cubealgs.com/pll/t-perm/). The model pushes the first top turn with the far index
 * finger when the wrist is up, where the guide flicks it with the near one unless the far one is
 * already in front. And it takes the middle finger when the index has just been used, where the guide
 * uses the index for every single turn of the top.
 */
export function fingerTricks(algorithm: string): Motion[] {
  const moves = algorithm.replace(/[()]/g, ' ').replace(/2'/g, '2').split(/\s+/).filter(Boolean)
  const { steps } = readHands(moves)
  const index: Record<Hand, string> = { left: 'home', right: 'home' }
  const wrist = { left: 0, right: 0 }
  return moves.map((move, at): Motion => {
    const { fingers, wrists, grip } = steps[at]
    const taken = grip && (['left', 'right'] as const).flatMap((hand, side) => {
      if (grip[side] === wrist[hand] && at) return []
      const changed = grip[side] !== wrist[hand]
      wrist[hand] = grip[side]
      return changed ? [gripText(hand, grip[side])] : []
    })
    const note = taken?.length && !/^[xyz]/.test(moves[at - 1] ?? '') ? sentence(`${at ? 'regrip, ' : 'start with the '}${taken.join(', ')}.`) : undefined
    wrist.left += wrists[0]
    wrist.right += wrists[1]
    if (/^[xyz]/.test(move)) return { move, parts: [], text: 'Turn the cube', grip: note }
    if (!fingers.length) {
      const hand = /^[Ll]/.test(move) ? 'left' : 'right'
      return { move, hand, parts: ['wrist'], text: `${sentence(hand)} wrist`, grip: note }
    }
    const names = fingers.map(({ name }) => name)
    let hand: Hand = names[0].startsWith('l') ? 'left' : 'right'
    const parts = partsOf(move, names)
    const left = fingers.find(({ name }) => name.endsWith('Index'))?.left
    let push = move === 'M' || (left === 'home' && parts[0] === 'index')
    if (push && /^[Uu]/.test(move) && index[hand] !== 'uflick') {
      hand = hand === 'left' ? 'right' : 'left'
      push = false
      index[hand] = 'uflick'
    } else if (left) index[hand] = left
    const text = `${sentence(hand)} ${parts.join(', then ')}${push ? ', push' : ''}`
    return { move, hand, parts, text, grip: note }
  })
}
