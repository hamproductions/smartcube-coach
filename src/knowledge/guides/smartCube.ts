import type { Guide } from '../types'
import { SOURCES } from './sources'

export const smartCubeGuides: Guide[] = [
  {
    id: 'what-the-cube-reports', topic: 'smart-cube', title: 'What a smart cube knows and what it does not',
    line: 'Read the numbers knowing what the cube could really see.',
    blocks: [
      { kind: 'text', text: 'A smart cube feels its sides turn. For every quarter turn it sends which side moved, which way, and when. From a known start, that is enough to know where every piece is. Many cubes also send their full state and battery level, and some send how they are tilted.' },
      { kind: 'steps', heading: 'So the app can tell you', steps: [
        'Every turn of a solve and the time between turns.',
        'Where you stopped and for how long.',
        'When the cross, each pair and each last layer step was done.',
        'Which case came up and which turns you used.'
      ] },
      { kind: 'steps', heading: 'The cube cannot know', steps: [
        'Where you were looking, or why you stopped.',
        'Which finger you used.',
        'That a side is only part of the way round. It reports whole quarter turns.',
        'How you hold it, unless it can sense tilt.'
      ] },
      { kind: 'text', heading: 'Two things that look odd', text: 'A turn of the middle layer arrives as two outer sides turning at once, because the cube only reports outer sides. The app puts them back together. The clock inside the cube also runs a little fast or slow, so the app checks it against the computer.' },
      { kind: 'rule', text: 'The cube shows where the time went. Only you know why.' }
    ],
    related: ['find-one-thing', 'cube-out-of-step', 'cube-asks-for-address'],
    sources: [SOURCES.library]
  },
  {
    id: 'cube-out-of-step', topic: 'smart-cube', title: 'When the cube on screen is wrong',
    line: 'Get the app and the cube in your hands to agree again.',
    blocks: [
      { kind: 'text', text: 'The app follows your cube by adding up turns. If one turn is missed, every picture after it is wrong, even though the cube keeps working. It can happen when the connection drops, when a corner twists, or when you take the cube apart.' },
      { kind: 'steps', heading: 'Put it right', steps: [
        'Solve the cube in your hands completely. Line up the top layer too.',
        'Turn the bottom layer four times in a row. It tells the app that your cube is solved. "My cube is solved" in the menu does the same.',
        'Turn one side and check that the same side turns on screen.'
      ] },
      { kind: 'steps', heading: 'If nothing moves at all', steps: [
        'Turn a side to wake the cube. Many fall asleep when left alone.',
        'Look at the battery level at the end of the bar.',
        'Disconnect and connect again.',
        'Close other apps or tabs that may be holding the cube.'
      ] },
      { kind: 'text', text: 'Only do this when the cube really is solved. If it is not, the app starts from a wrong place and every scramble check after that will fail.' },
      { kind: 'text', text: 'A twisted corner cannot be seen from the turns. If the cube cannot be solved, twist the corner back by hand, solve it, and then reset.' },
      { kind: 'rule', text: 'Solve first, then reset.' }
    ],
    related: ['what-the-cube-reports', 'cube-asks-for-address'],
    sources: [SOURCES.library, SOURCES.browser]
  },
  {
    id: 'cube-asks-for-address', topic: 'smart-cube', title: 'Why some cubes ask for an address',
    line: 'Know what the address is, where to find it and why you need it only once.',
    blocks: [
      { kind: 'text', text: 'Some makers scramble what their cubes send. The key is partly made from the cube\'s own Bluetooth address, a row of six pairs of letters and digits. Without the address the app gets data it cannot read.' },
      { kind: 'text', heading: 'Why the app does not just know it', text: 'A web page is not simply told the address of a Bluetooth device. The app first tries to read it from the signal the cube sends out. Not every browser passes that on.' },
      { kind: 'steps', heading: 'What the app tries, in order', steps: [
        'It reads the address from the cube\'s own signal.',
        'It uses the address that worked last time in this browser.',
        'For some GAN cubes it works the address out from the name and the data.',
        'Only then it asks you.'
      ] },
      { kind: 'steps', heading: 'If it asks', steps: [
        'Open the maker\'s own app, connect the cube and look for the address in the cube details. It may be called MAC.',
        'Type it in once. This browser keeps it for that cube.',
        'If the cube connects but sends nothing, the address is probably wrong. Check it for a mixed up letter.'
      ] },
      { kind: 'text', text: 'Cubes need Chrome or Edge, on a computer or an Android phone. Other browsers do not let a page talk to them.' },
      { kind: 'rule', text: 'You type it once per cube and browser.' }
    ],
    related: ['cube-out-of-step', 'what-the-cube-reports'],
    sources: [SOURCES.libraryAddress, SOURCES.libraryKey, SOURCES.browser]
  }
]
