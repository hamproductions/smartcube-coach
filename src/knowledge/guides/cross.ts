import type { Guide } from '../types'
import { SOURCES } from './sources'

export const crossGuides: Guide[] = [
  {
    id: 'plan-the-cross', topic: 'cross', title: 'Plan the whole cross',
    line: 'Use the 15 seconds so that your hands start with nothing left to decide.',
    blocks: [
      { kind: 'text', text: 'A cross is short. Solved the shortest way, one colour takes just under six turns on average and never more than eight. That is few enough to hold in your head before you start.' },
      { kind: 'text', heading: 'Think about the four edges together', text: 'Placing one edge, then the next, costs turns. Look for two edges that can share a turn. Edges only have to sit right next to each other. A turn of the bottom lines all four up with the centres at the end.' },
      { kind: 'steps', heading: 'Spend the 15 seconds like this', steps: [
        'Find all four edges.',
        'Say the turns in order, in your head, as far as the last edge.',
        'Run through them once more. If a step is foggy, fix that step.',
        'Use any time left to find a corner for the first pair.',
        'Put the cube down and start before 15 seconds. The judge calls out at 8 and at 12.'
      ] },
      { kind: 'play', heading: 'One cross, one run', setup: "L' U' L U2 B U B' L U L' U' R U R' U' R' F R2 U' R' U' R U R' F' D' R L' D2 F' R", moves: "F' R' L F D'", note: 'Five turns finish the cross. Watch once, then turn it with your eyes closed.' },
      { kind: 'rule', text: 'If you cannot say the last turn, do not make the first one. Practise without the time limit until you can.' }
    ],
    sheets: ['cross'], drills: [{ trainer: 'cross-plan' }], related: ['first-pair-in-the-cross', 'competition-rules'],
    sources: [SOURCES.crossStudy, SOURCES.crossTips, SOURCES.crossAndSight, SOURCES.rules]
  },
  {
    id: 'first-pair-in-the-cross', topic: 'cross', title: 'See the first pair during the cross',
    line: 'Go from the cross into the first pair without a stop.',
    blocks: [
      { kind: 'text', text: 'The stop after the cross is easy to miss because it feels like finishing something. If the cross is planned, your eyes have no work to do while your hands turn it. Give them the first pair.' },
      { kind: 'text', heading: 'Pick pieces that stay put', text: 'In inspection, look for a corner and its edge that your cross turns do not touch. They will be in the same place when the cross is done, so there is nothing to follow. Later, follow one piece that does move.' },
      { kind: 'play', setup: "L' U' L U2 B U B' L U L' U R U R' U R' D F' R D'", moves: "D R' F D' R U' R U' R'", note: 'The cross is done after five turns. The first pair waits at the back left of the top the whole time, then goes in.' },
      { kind: 'steps', heading: 'Build it up', steps: [
        'Plan the cross. Then find one corner that will not move.',
        'Turn the cross slower than you can, looking only at that corner.',
        'When that is easy, find its edge as well.',
        'Go straight into the pair. A slow start with no stop counts. A fast cross with a stop does not.'
      ] },
      { kind: 'rule', text: 'During the last two cross turns your eyes are already on the pair.' }
    ],
    sheets: ['cross', 'f2l'], drills: [{ trainer: 'cross-goal', preset: { kind: 'cross-goal', pairs: 1 } }], related: ['plan-the-cross', 'where-eyes-go'],
    sources: [SOURCES.crossTips, SOURCES.crossAndSight]
  },
  {
    id: 'extended-cross', topic: 'cross', title: 'When an extended cross is worth it',
    line: 'Know which scrambles let you solve the first pair together with the cross.',
    blocks: [
      { kind: 'text', text: 'An extended cross, or X-cross, finishes the cross and one pair in the same run. On the right scramble it removes most of a pair. On the wrong one it costs a longer plan and a shaky start.' },
      { kind: 'compare', heading: 'The same scramble, two ways',
        before: { title: 'Cross, then pair', setup: "L' U' L U2 B U B' L U L' U' R U R' U' R' F R2 U' R' U' R U R' F' L' D2 R D' F'", moves: "F D' L U' R' F R F' R U R'", note: 'The shortest cross takes three turns. The pair then needs eight more.' },
        after: { title: 'Both at once', setup: "L' U' L U2 B U B' L U L' U' R U R' U' R' F R2 U' R' U' R U R' F' L' D2 R D' F'", moves: "F' D R' D2", note: 'Four turns finish the cross and the front right pair together.' } },
      { kind: 'steps', heading: 'Go for it when', steps: [
        'A corner and its edge already sit together, or one turn of your cross joins them.',
        'You can say the whole run before you start.',
        'It is not much longer than the plain cross.'
      ] },
      { kind: 'text', text: 'Otherwise take the plain cross and see the first pair on the way. Many scrambles are just as fast that way, so an extended cross is a chance you take, not a habit.' },
      { kind: 'rule', text: 'Ten seconds of looking and still not sure: solve the plain cross.' }
    ],
    sheets: ['cross'], drills: [{ trainer: 'cross-goal', preset: { kind: 'cross-goal', pairs: 1 } }], related: ['plan-the-cross', 'first-pair-in-the-cross'],
    sources: [SOURCES.crossTips, SOURCES.crossAndSight]
  }
]
