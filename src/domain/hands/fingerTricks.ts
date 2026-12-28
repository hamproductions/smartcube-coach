import { readHands, type FingerName } from './handModel'
import { DOUBLE_SLICE, WRITTEN, WRITTEN_TURNS, type WrittenTricks } from './written'

export type Hand = 'left' | 'right'
export type Part = 'wrist' | 'thumb' | 'index' | 'middle' | 'ring' | 'little'
export type Motion = {
  move: string
  /** Nothing for a turn of the whole cube. */
  hand?: Hand
  parts: Part[]
  /** What to say about it, such as "Left index, push". */
  text: string
  /** A new grip to take before this turn, or the grip to start in. */
  grip?: string
  /** Where each thumb is before the turn, in quarter turns of the wrist: -1 underneath, 0 on the front, 1 on top, 2 and -2 behind. */
  thumbs: Record<Hand, number>
  /** A half turn made in the direction of the primed turn. */
  isBackwards?: boolean
  /** The source names the fingers of a double turn, not which one comes first. */
  isAnyOrder?: boolean
  /** Turned in one motion with the one before it. */
  isTogether?: boolean
  /** Read from a source, not worked out. */
  isWritten?: boolean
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

const FINGER: Record<string, Part> = { i: 'index', m: 'middle', r: 'ring', p: 'little', t: 'thumb' }

/** `lrm` is the left hand, ring and then middle. With a question mark the order is open. */
function readHand(word: string): Pick<Motion, 'hand' | 'parts' | 'text' | 'isAnyOrder'> {
  const hand = word[0] === 'l' ? 'left' : 'right'
  const isAnyOrder = word.endsWith('?')
  const parts = [...word.slice(1).replace('?', '')].map((letter) => FINGER[letter])
  return { hand, parts, text: `${sentence(hand)} ${parts.join(isAnyOrder ? ' and ' : ', then ')}`, ...(isAnyOrder ? { isAnyOrder } : {}) }
}

/**
 * Fingers pull a layer towards their own hand. With the wrist turned, the front or the back is what the top is otherwise, or
 * the bottom when it is flicked from below. The slice is flicked up from behind.
 */
function goesBack(move: string, hand: Hand | undefined, wristTurn = 0, isFromBelow = /^[Dd]/.test(move)) {
  if (!move.includes('2')) return false
  if (wristTurn) return /^[Ll]/.test(move) ? wristTurn > 0 : wristTurn < 0
  if (/^M/.test(move)) return true
  return hand === (isFromBelow ? 'right' : 'left')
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
    const thumbs = { ...wrist }
    wrist.left += wrists[0]
    wrist.right += wrists[1]
    if (/^[xyz]/.test(move)) return { move, parts: [], text: 'Turn the cube', grip: note, thumbs }
    if (move === 'M2') return { move, ...readHand(DOUBLE_SLICE.hands), grip: note, thumbs, isWritten: true, isBackwards: true }
    if (!fingers.length) {
      const hand = /^[Ll]/.test(move) ? 'left' : 'right'
      return { move, hand, parts: ['wrist'], text: `${sentence(hand)} wrist`, grip: note, thumbs, isBackwards: goesBack(move, hand, wrists[hand === 'left' ? 0 : 1]) }
    }
    const names = fingers.map(({ name }) => name)
    let hand: Hand = names[0].startsWith('l') ? 'left' : 'right'
    // The model works middle and ring together for a double flick from below, and only notes where the ring finger ends.
    const isFromBelow = move.includes('2') && fingers.length === 1 && fingers[0].left === 'dflick'
    if (isFromBelow) return { move, hand, ...readHand(`${hand[0]}rm?`), grip: note, thumbs, isBackwards: goesBack(move, hand, 0, true) }
    const parts = partsOf(move, names)
    const left = fingers.find(({ name }) => name.endsWith('Index'))?.left
    let push = move === 'M' || (left === 'home' && parts[0] === 'index')
    if (push && /^[Uu]/.test(move) && index[hand] !== 'uflick') {
      hand = hand === 'left' ? 'right' : 'left'
      push = false
      index[hand] = 'uflick'
    } else if (left) index[hand] = left
    const text = `${sentence(hand)} ${parts.join(', then ')}${push ? ', push' : ''}`
    return { move, hand, parts, text, grip: note, thumbs, isBackwards: goesBack(move, hand) }
  })
}

const quarters = (move: string) => (move.includes('2') ? 2 : move.endsWith("'") ? -1 : 1)

export function readWritten({ algorithm, thumb, hands }: WrittenTricks): Motion[] {
  const words = hands.split(' ')
  let right: number = thumb
  return algorithm.split(' ').map((move, at): Motion => {
    const [, regrip, word, together] = /^(?:\|(-?\d))?([a-z]+[+-]?)(&)?$/.exec(words[at])!
    if (regrip) right = Number(regrip)
    const grip = regrip || !at ? sentence(`${at ? 'new grip, ' : 'start with the '}${gripText('right', right)}.`) : undefined
    const thumbs = { left: 0, right }
    const common = { move, thumbs, isWritten: true, ...(grip ? { grip } : {}), ...(together ? { isTogether: true } : {}) }
    if (word[0] !== 'w') return { ...common, ...readHand(word), isBackwards: goesBack(move, word[0] === 'l' ? 'left' : 'right') }
    const turned = word === 'w-' ? -2 : quarters(move)
    right += turned
    return { ...common, hand: 'right', parts: ['wrist'], text: 'Right wrist', isBackwards: goesBack(move, 'right', turned) }
  })
}

const plain = (algorithm: string) => algorithm.replace(/[()]/g, ' ').replace(/2'/g, '2').trim().split(/\s+/).join(' ')
/** Top turns before and after are the solver's own business, and so is the order of two layers that do not touch. */
const compared = (algorithm: string) => plain(algorithm).replace(/^(U2?'? )+|( U2?'?)+$/g, '').replace(/\b(U2?'?) (D2?'?)(?= |$)/g, '$2 $1')

/** The written turns in the order they are shown, with the top turns the source leaves out before and after them. */
function inShownOrder(written: Motion[], shown: string[]): Motion[] | undefined {
  const left = [...written]
  const motions = shown.map((move): Motion | undefined => {
    const at = left.slice(0, 2).findIndex((motion) => motion.move === move)
    if (at === 0 || (at === 1 && /^[UD]/.test(left[0].move) && /^[UD]/.test(move))) return left.splice(at, 1)[0]
    return /^U/.test(move) && (left.length === written.length || !left.length) ? { ...fingerTricks(move)[0], grip: undefined, thumbs: (left[0] ?? written.at(-1)!).thumbs } : undefined
  })
  if (left.length || motions.some((motion) => !motion)) return undefined
  const found = motions as Motion[]
  // Two layers in one motion stay one motion, whichever is named first.
  return found.map((motion, index) => {
    const isPair = (at: number) => at > 0 && at < found.length && Boolean(found[at].isTogether || found[at - 1].isTogether) && /^[UD]/.test(found[at].move) && /^[UD]/.test(found[at - 1].move) && found[at].move[0] !== found[at - 1].move[0]
    return { ...motion, isTogether: isPair(index) }
  })
}

/** `by` is whose hands they are. Without it `sources` name single turns: which turn, and who wrote it down. */
export type HandReport = { motions: Motion[]; by?: string; sources: Array<{ turn?: string; name: string; url: string }> }

/** What the hands do: as written down where a source has it, otherwise worked out by the model, with the single turns that are written down put in. */
export function handsFor(algorithm: string): HandReport {
  const written = WRITTEN.find((entry) => compared(entry.algorithm) === compared(algorithm))
  const inOrder = written && inShownOrder(readWritten(written), plain(algorithm).split(' '))
  if (written && inOrder) return { motions: inOrder, by: written.by, sources: [written.source] }
  const known = WRITTEN_TURNS.filter(({ algorithms }) => algorithms.some((entry) => compared(entry) === compared(algorithm)))
  const motions = fingerTricks(algorithm).map((motion) => {
    const turn = known.find((entry) => entry.turn === motion.move)
    return turn ? { ...motion, ...readHand(turn.hands), isWritten: true, isBackwards: goesBack(motion.move, turn.hands[0] === 'l' ? 'left' : 'right') } : motion
  })
  return { motions, sources: [...known.map(({ turn, source }) => ({ turn, ...source })), ...(motions.some(({ move }) => move === 'M2') ? [{ turn: 'M2', ...DOUBLE_SLICE.source }] : [])] }
}
