import type { Guide } from '../types'
import { SOURCES } from './sources'

export const turningGuides: Guide[] = [
  {
    id: 'home-grip', topic: 'turning', title: 'Home grip and when to leave it',
    line: 'Start and end each step with your hands in the same place.',
    blocks: [
      { kind: 'text', text: 'In the home grip both thumbs rest on the front and the other fingers reach round the back. From there the wrists turn the sides and the index fingers push the top, without letting go.' },
      { kind: 'text', text: 'Moving a hand to a new place is a regrip. Each one is short, but it sits between two turns, so it breaks the run. Many people do not notice theirs.' },
      { kind: 'steps', heading: 'Find your regrips', steps: [
        'Pick one algorithm you use a lot. Do it very slowly.',
        'Say "move" each time a hand lets go of the cube.',
        'Take the first one. Try starting with the thumb a little higher or lower, or push that turn with another finger.',
        'Change only that. Do it ten times before you judge.'
      ] },
      { kind: 'text', heading: 'A regrip can be right', text: 'Some algorithms are faster with one calm change of grip than with a twisted wrist. Compare whole runs, from the turn before to the turn after. Your hands decide, not a video.' },
      { kind: 'text', text: 'End every top pattern with both thumbs on the front. The last step starts there. After the final algorithm the grip matters less, as long as you can push the top once more.' },
      { kind: 'rule', text: 'If something hurts, stop and change the motion.' }
    ],
    sheets: ['triggers'], drills: [{ trainer: 'time-attack' }], related: ['top-layer-both-hands', 'chunks'],
    sources: [SOURCES.fingerTips, SOURCES.grips, SOURCES.gripsToo]
  },
  {
    id: 'top-layer-both-hands', topic: 'turning', title: 'Push the top with both hands',
    line: 'Turn the top either way, once or twice, without moving your grip.',
    blocks: [
      { kind: 'text', text: 'The top layer turns more often than any other in F2L. If one hand does all of it, that hand has to reach, and the other waits.' },
      { kind: 'steps', heading: 'Which finger pushes', steps: [
        'One turn clockwise: right index finger, pulling the back right corner towards you.',
        'One turn the other way: left index finger, pulling the back left corner towards you.',
        'A double turn: index finger, then middle finger, in one flick.',
        'Learn the double turn with both hands. The free hand differs from case to case.'
      ] },
      { kind: 'play', heading: 'One push from each hand', setup: "U R U' R'", moves: "R U R' U'", note: 'The first top turn is a right finger, the second a left finger. The right wrist does the side.' },
      { kind: 'text', heading: 'Clean before quick', text: 'A top layer that stops a little short blocks the next side turn. That feels like a bad cube, but it is a turn that was not finished. Use less force and land each turn exactly.' },
      { kind: 'steps', heading: 'Five minutes', steps: [
        'Twenty single pushes with each hand, landing square.',
        'Twenty double flicks with each hand.',
        'Then the run above, slowly, until it is one motion.'
      ] },
      { kind: 'rule', text: 'The hand that is not turning a side pushes the top.' }
    ],
    sheets: ['triggers'], drills: [{ trainer: 'pacer' }], related: ['home-grip', 'last-turn'],
    sources: [SOURCES.grips, SOURCES.gripsToo]
  },
  {
    id: 'chunks', topic: 'turning', title: 'Learn algorithms in chunks',
    line: 'Remember three motions instead of fourteen letters.',
    blocks: [
      { kind: 'text', text: 'Most algorithms are built from a few short runs called triggers. Your hands already know them from F2L. Seen that way, a new algorithm is a short list of things you can do.' },
      { kind: 'play', heading: 'Two chunks, one algorithm', setup: "F R' F' R U R U' R'", moves: "R U R' U' R' F R F'", note: 'A sexy move, then a sledgehammer. Eight turns, two things to remember.' },
      { kind: 'cases', heading: 'The same chunks elsewhere', cases: [
        { id: 'oll-45', note: 'One front turn, a sexy move, and the front turn back.' },
        { id: 'oll-27', note: 'An insert, one top turn, and a double insert.' },
        { id: 'pll-t', note: 'It opens with a sexy move.' }
      ] },
      { kind: 'steps', heading: 'Learn a new one', steps: [
        'Cut it into chunks. The triggers sheet shows the common ones.',
        'Do each chunk alone until it is one motion.',
        'Join the first two, then add the next.',
        'Slow down where two chunks meet. Stops hide there.'
      ] },
      { kind: 'text', text: 'If you always stop at the same spot, you never learned that join. Drill the last two turns before it and the first two after it.' },
      { kind: 'rule', text: 'An algorithm is learned when it runs in one piece, not when you can recite it.' }
    ],
    sheets: ['triggers', 'oll'], drills: [{ trainer: 'cases', preset: { kind: 'cases', set: 'OLL', mode: 'Drill', ids: ['oll-33', 'oll-45', 'oll-27'] } }], related: ['home-grip', 'practise-one-case'],
    sources: [SOURCES.lastLayerTips, SOURCES.grips]
  }
]
