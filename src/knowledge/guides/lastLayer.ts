import type { Guide } from '../types'
import { SOURCES } from './sources'

export const lastLayerGuides: Guide[] = [
  {
    id: 'see-oll-early', topic: 'last-layer', title: 'See the top pattern before the last pair is in',
    line: 'Start OLL the moment the last pair lands.',
    blocks: [
      { kind: 'text', text: 'The last pair is where many solvers relax, because there is no other pair to find. The top pattern is the next thing to find, and part of it is already decided.' },
      { kind: 'text', heading: 'Edges first', text: 'A plain insert, made of side and top turns only, flips no edge. The edges that show yellow before it still show yellow after it. So you can know the shape early: dot, line, bent line or cross.' },
      { kind: 'play', setup: "F U R U' R' F' R U R'", moves: "R U' R' F R U R' U' F'", note: 'Three turns put the last pair in and leave a T shape. The algorithm follows with no pause.' },
      { kind: 'steps', heading: 'Practise it in two sizes', steps: [
        'Set up a last pair. Count the yellow edges on top and the one in the open slot. Say the shape, insert, check.',
        'When that is easy, watch one corner as well and guess the whole pattern.',
        'In solves, turn the last insert slower than usual and look only at the top.'
      ] },
      { kind: 'text', text: 'Finish the pair with both thumbs on the front. Most top patterns start from there, so your hands are ready when your eyes are.' },
      { kind: 'rule', text: 'Your eyes leave the last pair before your hands do.' }
    ],
    sheets: ['oll'], drills: [{ trainer: 'edge-orientation' }, { trainer: 'time-attack' }], related: ['edges-on-the-last-pair', 'pll-from-two-sides'],
    sources: [SOURCES.zemdegs, SOURCES.fingerTips]
  },
  {
    id: 'pll-from-two-sides', topic: 'last-layer', title: 'Name the PLL from two sides',
    line: 'Know the last step from the front and right, without turning anything to check.',
    blocks: [
      { kind: 'text', text: 'The six stickers along the top of the front and right sides are always enough. All 21 cases, from all four angles, give a different picture there. So a turn of the top just to look is time you can save.' },
      { kind: 'text', heading: 'What to look for, in order', text: 'First a bar: three stickers of one colour. Then headlights: two matching corners with something else between them. Then a block: a corner and the edge next to it in one colour. One sign gives you the family. The other side tells you which one.' },
      { kind: 'cases', heading: 'Signs that settle it fast', cases: [
        { id: 'pll-ua', note: 'A bar on one side and headlights on the other three.' },
        { id: 'pll-jb', note: 'A bar on one side and a block on every other.' },
        { id: 'pll-h', note: 'Headlights on all four sides. Z perm has them too.' },
        { id: 'pll-e', note: 'No bar, no headlights and no block anywhere.' }
      ] },
      { kind: 'steps', heading: 'Train the eyes alone', steps: [
        'Show a case from a random angle and say its name. Do not solve it.',
        'When you mix up two cases, put them side by side and find the one sticker that differs.',
        'Then start looking while the last turns of OLL still run.'
      ] },
      { kind: 'rule', text: 'Do not turn the top to look. Name it, or guess and learn.' }
    ],
    sheets: ['pll-two-sides', 'pll'], drills: [{ trainer: 'cases', preset: { kind: 'cases', set: 'PLL', mode: 'Recognize', ids: ['pll-ua', 'pll-ub', 'pll-h', 'pll-z', 'pll-ja', 'pll-jb', 'pll-f', 'pll-e'] } }], related: ['last-turn', 'see-oll-early'],
    sources: [SOURCES.pllSight, SOURCES.pllOrder]
  },
  {
    id: 'last-turn', topic: 'last-layer', title: 'Know the last top turn early',
    line: 'Finish the solve without stopping to look which way the top goes.',
    blocks: [
      { kind: 'text', text: 'After the PLL the top often needs one more turn. If you find out which one only when the algorithm ends, you pay for a look at the worst moment. You can know it before you begin.' },
      { kind: 'text', heading: 'Use a piece that ends where it started', text: 'Many PLL algorithms leave part of the top as it was. Compare that part with the side it sits on. If it is a quarter turn off now, it will be a quarter turn off at the end.' },
      { kind: 'play', heading: 'T perm, with the answer in view', setup: "U' F R U' R' U R U R2 F' R U R U' R'", moves: "R U R' U' R' F R2 U' R' U' R U R' F' U", note: 'The two matching stickers at the front left end where they started. They are one turn away from their own side, so the solve ends with that turn.' },
      { kind: 'steps', heading: 'Learn one case at a time', steps: [
        'Do the algorithm on a solved cube and see which top pieces end where they were.',
        'Set the case up with the top turned a random way.',
        'Say the last turn out loud, then solve without stopping.',
        'Practise the last turn with either hand, from the grip the algorithm ends in.'
      ] },
      { kind: 'rule', text: 'Say the last turn before the first one.' }
    ],
    sheets: ['pll'], drills: [{ trainer: 'cases', preset: { kind: 'cases', set: 'PLL', mode: 'Drill', ids: ['pll-t', 'pll-ja', 'pll-jb', 'pll-ua', 'pll-ub'] } }], related: ['pll-from-two-sides', 'top-layer-both-hands'],
    sources: [SOURCES.pllSight, SOURCES.lastLayerTips, SOURCES.fingerTips]
  },
  {
    id: 'what-to-learn-next', topic: 'last-layer', title: 'What to learn after full OLL and PLL',
    line: 'Pick the next set by what it gives back, not by how impressive it is.',
    blocks: [
      { kind: 'text', text: 'You know 57 top patterns and 21 last steps. If you still stop between pairs, more algorithms will not fix that. Work on the pairs first and add a set on the side.' },
      { kind: 'steps', heading: 'In this order', steps: [
        'COLL, 40 cases. When the yellow cross is already there, it finishes the top and puts the corners home. Only an edge case or nothing is left. The cross shows up by itself in one solve out of eight.',
        'Winter variation, 27 cases. When the last pair is joined and the cross is there, it puts the pair in and finishes the top.',
        'ZBLL, 472 cases. One algorithm for the whole last layer once the cross is there. Take it in small groups, and only if you enjoy it.',
        'OLLCP, 342 cases here. It fixes the corners during any top pattern. Pick a few you like and leave the rest.'
      ] },
      { kind: 'text', text: 'ZBLS, 303 cases here, puts in the last pair and makes the cross every time. It only makes sense next to ZBLL.' },
      { kind: 'text', text: 'Counts differ a little between lists. COLL first is common advice. The rest is debated: some coaches say start ZBLL below 15 seconds, others say leave it to the very fastest.' },
      { kind: 'rule', text: 'A set is learned when you use it in a timed solve without thinking.' }
    ],
    sheets: ['coll', 'winter'], drills: [{ trainer: 'cases', preset: { kind: 'cases', set: 'COLL', mode: 'Drill', ids: [] } }], related: ['edges-on-the-last-pair', 'practise-one-case', 'stop-less'],
    sources: [SOURCES.sets, SOURCES.zbll, SOURCES.f2lTips]
  }
]
