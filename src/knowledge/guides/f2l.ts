import type { Guide } from '../types'
import { SOURCES } from './sources'

export const f2lGuides: Guide[] = [
  {
    id: 'order-of-pairs', topic: 'f2l', title: 'Which pair to solve next',
    line: 'Choose the pair that leaves the rest of the solve easy to see.',
    blocks: [
      { kind: 'text', text: 'Often two pairs are ready at once. The shorter one is not always the better one. What you can see after it matters as much.' },
      { kind: 'steps', heading: 'Choose in this order', steps: [
        'A pair you already see, with a solution you know. Never drop it to search for a better one.',
        'A pair that goes in without turning the cube in your hands.',
        'A pair for a back slot. Once the back is full, the open slots and most loose pieces are in front of you.',
        'A pair with a piece stuck in a slot comes last, unless the next insert frees it.'
      ] },
      { kind: 'play', heading: 'Back first, then front', setup: "R U R' U' L U L' U'", moves: "U L U' L' U R U' R'", note: 'The back left pair goes in with the first four turns. The front right pair follows with the next four, in plain view.' },
      { kind: 'text', text: 'Filling the back first is advice, not a law. A quick front pair beats a slow back pair. When both are close, take the back.' },
      { kind: 'rule', text: 'The best next pair is the one you can start now.' }
    ],
    sheets: ['f2l'], drills: [{ trainer: 'cross-goal', preset: { kind: 'cross-goal', pairs: 2 } }], related: ['no-cube-turns', 'where-eyes-go'],
    sources: [SOURCES.slots, SOURCES.edgesAo1k]
  },
  {
    id: 'no-cube-turns', topic: 'f2l', title: 'Fill the back slots from where you sit',
    line: 'Put pairs into the back without turning the whole cube.',
    blocks: [
      { kind: 'text', text: 'Turning the cube in your hands solves nothing, and every piece you were following jumps to a new place. Your eyes start over. Most of these turns happen because a back slot feels far away.' },
      { kind: 'compare', heading: 'The same pair, back left',
        before: { title: 'Turn the cube', setup: "L U' L'", moves: "y2 R U R'", note: 'Half a turn of the cube, then the insert. The pair is solved, but everything you saw has moved.' },
        after: { title: 'Stay still', setup: "L U' L'", moves: "L U L'", note: 'The same insert with the left hand. The pair is solved and the view never changed.' } },
      { kind: 'cases', heading: 'The short back inserts', cases: [
        { id: 'f2l-bl-4', note: 'Back left, left hand.' },
        { id: 'f2l-br-3', note: 'Back right, right hand.' }
      ] },
      { kind: 'steps', heading: 'Learn it in one sitting', steps: [
        'Do each insert ten times slowly while looking at the front of the cube.',
        'Solve pairs into the back slots only, untimed.',
        'Then allow one cube turn for all four pairs, and use it for an edge that needs it.'
      ] },
      { kind: 'rule', text: 'One cube turn per solve is plenty. If you make one, make it before you search, not after.' }
    ],
    sheets: ['f2l'], drills: [{ trainer: 'f2l-cube', preset: { kind: 'f2l', ids: ['f2l-bl-3', 'f2l-bl-4', 'f2l-br-3', 'f2l-br-4'] } }], related: ['order-of-pairs', 'edges-on-the-last-pair'],
    sources: [SOURCES.f2lTips, SOURCES.slots, SOURCES.edgesAo1k]
  },
  {
    id: 'stuck-edge', topic: 'f2l', title: 'When the edge sits in another slot',
    line: 'Use the open slot instead of digging the edge out first.',
    blocks: [
      { kind: 'text', text: 'The corner is on top, but its edge is stuck in a slot that is still open. The slow way takes the edge out, stops, and solves what comes up as a new pair. The open slot lets you do both in one run, because nothing solved is in it.' },
      { kind: 'compare', heading: 'The edge is in the back right slot',
        before: { title: 'Dig it out first', setup: "R U' R2 U R U'", moves: "R' U R U' R U2 R' U' R U R'", note: 'Eleven turns, and a new look after the first three.' },
        after: { title: 'One run', setup: "R U' R2 U R U'", moves: "U R' U' R2 U R'", note: 'Six turns. The edge joins its corner on the way out and the pair goes in.' } },
      { kind: 'cases', heading: 'The six to know', cases: [
        { id: 'f2l-stuck-edge-1' }, { id: 'f2l-stuck-edge-2' }, { id: 'f2l-stuck-edge-3' },
        { id: 'f2l-stuck-edge-4' }, { id: 'f2l-stuck-edge-5' }, { id: 'f2l-stuck-edge-6' }
      ] },
      { kind: 'text', text: 'The slot that held the edge stays open, so its own pair is still to come. The cross and every other solved pair are kept.' },
      { kind: 'rule', text: 'Edge in an open slot: bring the corner over it, then take both out together.' }
    ],
    sheets: ['f2l'], drills: [{ trainer: 'f2l-cube', preset: { kind: 'f2l', ids: [1, 2, 3, 4, 5, 6].map((entry) => `f2l-stuck-edge-${entry}`) } }], related: ['order-of-pairs', 'keep-the-next-pair'],
    sources: [SOURCES.wrongSlot]
  },
  {
    id: 'keep-the-next-pair', topic: 'f2l', title: 'Keep the next pair whole',
    line: 'Pick the insert that leaves a ready pair alone.',
    blocks: [
      { kind: 'text', text: 'Two loose pieces sometimes end up joined on top. That pair is almost free, unless your insert pulls it apart. A joined pair can go into the front right slot in more than one way, and each way moves different top pieces.' },
      { kind: 'compare', heading: 'Another pair is waiting on top',
        before: { title: 'It breaks', setup: "L' U' L U R U R' U'", moves: "R' F R F'", note: 'The front right pair is solved. The waiting pair came apart.' },
        after: { title: 'It stays', setup: "L' U' L U R U R' U'", moves: "U R U' R'", note: 'The front right pair is solved. The waiting pair is still joined and goes in next.' } },
      { kind: 'steps', heading: 'Train the choice', steps: [
        'Before you insert, look at the top for a corner and edge that are already joined.',
        'Ask what the insert does to that spot. The inserts sheet shows it for each one.',
        'If it would break, turn the top to another start and use another insert.'
      ] },
      { kind: 'text', text: 'Do this slowly first. In a real solve the choice only helps when it takes no time. If you have to think, take the insert you know.' },
      { kind: 'rule', text: 'Look at the waiting pair, not at the one you are inserting.' }
    ],
    sheets: ['inserts'], drills: [{ trainer: 'free-pair' }], related: ['where-eyes-go', 'edges-on-the-last-pair'],
    sources: [SOURCES.zemdegs, SOURCES.makisumi, SOURCES.edgesAo1k]
  },
  {
    id: 'edges-on-the-last-pair', topic: 'f2l', title: 'Turn the top edges with the last pair',
    line: 'Choose the last insert that gives you a yellow cross.',
    blocks: [
      { kind: 'text', text: 'The last pair has no pair after it to protect. So let it help the top instead. An insert made of side and top turns flips no edge. A sledgehammer flips two: the one at the front of the top, and the one hiding in the open slot. If both of those are wrong, you get them right for free.' },
      { kind: 'compare', heading: 'The same last pair',
        before: { title: 'Plain insert', setup: "R U R' U R U2 R' F R' F' R", moves: "U R U' R'", note: 'The pair is in. Only two of the four top edges show yellow.' },
        after: { title: 'Sledgehammer', setup: "R U R' U R U2 R' F R' F' R", moves: "R' F R F'", note: 'The pair is in and all four top edges show yellow.' } },
      { kind: 'text', heading: 'Why bother', text: 'With the cross done, one top pattern in 27 is already finished, against one in 216 without it. The patterns left are also the ones most people turn fastest.' },
      { kind: 'text', text: 'An edge on top is wrong when yellow is on its side. The edge in the open front right slot is wrong when its yellow faces right. Check both while the pair comes together. If deciding makes you stop, leave it. The stop costs more than it saves.' },
      { kind: 'rule', text: 'Front edge and slot edge both wrong: sledgehammer. Otherwise insert as usual.' }
    ],
    sheets: ['inserts', 'winter'], drills: [{ trainer: 'edge-orientation' }], related: ['see-oll-early', 'what-to-learn-next'],
    sources: [SOURCES.edgesAo1k, SOURCES.edgesSolved]
  }
]
