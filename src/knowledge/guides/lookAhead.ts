import type { Guide } from '../types'
import { SOURCES } from './sources'

export const lookAheadGuides: Guide[] = [
  {
    id: 'stop-less', topic: 'look-ahead', title: 'Turn slower to stop less',
    line: 'Find the speed where your hands never have to wait for your eyes.',
    blocks: [
      { kind: 'text', text: 'Stops cost more than slow turns. Take a solve of 60 turns. At six turns a second without a stop it takes ten seconds. At eight a second with three seconds of stops it takes ten and a half. The faster hands lost.' },
      { kind: 'text', text: 'Fast bursts also make the next stop longer. Pieces fly past, so you look for them again after every pair. At an even pace you can follow them.' },
      { kind: 'steps', heading: 'Slow solves', steps: [
        'Turn the clock off, or do not look at it.',
        'Solve at about half your normal speed. Every turn follows the last one at the same pace.',
        'If you stop between two pairs, you were too fast. Go slower on the next solve.',
        'When several solves in a row have no stop, go up a little.'
      ] },
      { kind: 'text', heading: 'Let a beat set the pace', text: 'The turn pacer gives one beat per turn. Pick a beat you can hold through all four pairs. The hard moments are the ones between two pairs. If you miss beats there, that is where your eyes were late.' },
      { kind: 'text', text: 'Slow solves feel worse before they help. Do some in every session and keep the timed ones for later.' },
      { kind: 'rule', text: 'No stops first. Speed comes after.' }
    ],
    drills: [{ trainer: 'pacer' }, { trainer: 'checklist' }], related: ['where-eyes-go', 'split-a-session', 'find-one-thing'],
    sources: [SOURCES.makisumi, SOURCES.zemdegs, SOURCES.slowSolves]
  },
  {
    id: 'where-eyes-go', topic: 'look-ahead', title: 'Where your eyes go during a pair',
    line: 'Let your hands finish one pair while you find the next.',
    blocks: [
      { kind: 'text', text: 'Most stops start with a habit: watching a pair go in. Once you know how it will go in, looking at it tells you nothing new. That is the time to find the next one.' },
      { kind: 'steps', heading: 'One pair, two jobs', steps: [
        'See a pair and decide the whole solution.',
        'Start turning, and move your eyes away from it.',
        'Find a corner first. Two of its stickers are enough to know it.',
        'Then find the edge that belongs to it.',
        'Ease off during the last three turns, so the next pair stops moving before you need it.'
      ] },
      { kind: 'play', heading: 'Practise with this one', setup: "L U L' U2 R U R' U'", moves: "U R U' R' U2 L U' L'", note: 'Two pairs in one run. During the first four turns, look only at the second pair. It stays joined and goes in at the back left.' },
      { kind: 'text', heading: 'If you cannot look away', text: 'Then your hands do not know the pair well enough yet. Solve single pairs with your eyes closed until they go in every time. Finding only one piece of the next pair is already a good start.' },
      { kind: 'rule', text: 'Never watch a pair you have already decided.' }
    ],
    sheets: ['f2l'], drills: [{ trainer: 'pair-tracking' }, { trainer: 'cross-goal', preset: { kind: 'cross-goal', pairs: 2 } }], related: ['follow-a-piece', 'stop-less'],
    sources: [SOURCES.zemdegs, SOURCES.makisumi, SOURCES.slowSolves]
  },
  {
    id: 'follow-a-piece', topic: 'look-ahead', title: 'Follow a piece through the turns',
    line: 'Know where a piece will be without searching for it again.',
    blocks: [
      { kind: 'text', text: 'Following a piece is a skill of its own, and you can train it away from solves. The start is to learn what your most used inserts do to the top. There are only a few, and each does the same thing every time.' },
      { kind: 'play', heading: 'Watch the top edges', setup: "R U R'", moves: "R U' R'", note: 'The edge on the right of the top leaves and comes back to the same place. The one at the back ends up on the left.' },
      { kind: 'steps', heading: 'Three steps, each harder', steps: [
        'Pick one edge on top. Do the insert slowly and keep your eyes on it.',
        'Say where it will end up, then do the insert and check.',
        'Close your eyes, do the insert, point at the place, then look.'
      ] },
      { kind: 'text', text: 'Then do the same with a corner, and later with a corner and an edge together. Plan two pairs, solve both with your eyes closed, and look. It is slow and hard, and it is meant to be.' },
      { kind: 'text', text: 'In timed solves do not force it. Track what you can and keep turning.' },
      { kind: 'rule', text: 'Say the place before you turn. A guess you check teaches more than a look.' }
    ],
    sheets: ['inserts'], drills: [{ trainer: 'piece-tracking' }, { trainer: 'pair-tracking' }], related: ['where-eyes-go', 'keep-the-next-pair'],
    sources: [SOURCES.zemdegs, SOURCES.makisumi]
  }
]
