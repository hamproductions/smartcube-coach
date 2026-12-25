import type { Guide } from '../types'
import { SOURCES } from './sources'

export const practiceGuides: Guide[] = [
  {
    id: 'split-a-session', topic: 'practice', title: 'How to split a practice session',
    line: 'Spend part of each session fixing something and part of it just solving.',
    blocks: [
      { kind: 'text', text: 'Timed solves make what you know automatic. Drills change what you know. You need both, and most people only do the first.' },
      { kind: 'steps', heading: 'Forty minutes, for example', steps: [
        'Five minutes: loose solves without a clock, to warm up.',
        'Ten minutes: slow solves with no stops.',
        'Ten minutes: one weak spot. One. A few cases, or the cross.',
        'Fifteen minutes: normal timed solves.',
        'Before you put the cube down, write one line: what stopped you most?'
      ] },
      { kind: 'text', heading: 'How much of each', text: 'There is no measured answer. Feliks Zemdegs keeps at least half his time for plain solving, and advises more drilling for anyone who wants to change how they solve. One training site gives two fifths drills as a rough rule above 20 seconds, and more drilling as you get near 15. Start near half and half.' },
      { kind: 'text', text: 'Short and often beats one long evening. When you stop paying attention, stop. A break of a few days does no harm.' },
      { kind: 'text', text: 'Times often stand still for weeks and then drop. Judge a month, not an evening. The Coach page can plan the session for you.' },
      { kind: 'rule', text: 'One weak spot per session.' }
    ],
    drills: [{ trainer: 'checklist' }, { trainer: 'pacer' }], related: ['practise-one-case', 'stop-less', 'find-one-thing'],
    sources: [SOURCES.zemdegsPractice, SOURCES.audit]
  },
  {
    id: 'practise-one-case', topic: 'practice', title: 'How to practise one case',
    line: 'Turn a case you avoid into one you do not think about.',
    blocks: [
      { kind: 'text', text: 'A slow case is slow for one of three reasons. You do not see it, you do not remember it, or your hands get stuck. Find out which, because each needs a different drill.' },
      { kind: 'steps', heading: 'Find the reason', steps: [
        'Slow to start: you do not see it. Look at it from all four angles and name it. No turning.',
        'You start and then blank: you do not remember it. Do it slowly from memory, then again an hour later.',
        'It locks or stops halfway: it is your hands. Do the two chunks around the stop until they join.'
      ] },
      { kind: 'steps', heading: 'Then repeat it well', steps: [
        'Five slow, perfect ones.',
        'Five at a medium pace.',
        'If all were clean, five a little faster. At the first lock, go back a step.',
        'Mix it with cases you know, so you have to notice it.'
      ] },
      { kind: 'text', heading: 'Come back to it', text: 'A case you drilled today is not learned today. Do it tomorrow, then after a few days, then after a week. The coach in this app brings a case back after 1, 3, 7, 14 and 30 days. One or two new cases at a time is enough.' },
      { kind: 'rule', text: 'Never repeat a mistake at full speed.' }
    ],
    sheets: ['oll', 'pll'], drills: [{ trainer: 'cases' }, { trainer: 'time-attack' }], related: ['chunks', 'split-a-session'],
    sources: [SOURCES.pllSight, SOURCES.grips, SOURCES.audit]
  },
  {
    id: 'averages', topic: 'practice', title: 'How averages are counted',
    line: 'Read an average correctly and stop chasing one lucky solve.',
    blocks: [
      { kind: 'text', text: 'An average of 5 is not the plain mean. The best and the worst solve are taken out and the middle three are averaged. That way one lucky solve or one disaster does not decide the result.' },
      { kind: 'steps', heading: 'An example', steps: [
        'Five solves: 17.2, 18.0, 18.4, 19.1 and 24.6.',
        'Take out 17.2 and 24.6.',
        'The mean of the other three is 18.5. That is the average.'
      ] },
      { kind: 'text', heading: 'Solves that do not count', text: 'A solve that ends unsolved is a DNF, did not finish. In an average of 5, one DNF is simply the worst solve and gets taken out. Two DNFs make the whole average a DNF. A two second penalty is added to the time before anything is sorted.' },
      { kind: 'text', heading: 'Longer averages', text: 'This app writes them as ao5, ao12, ao50 and ao100. It takes out one solve at each end of 12, three at each end of 50 and five at each end of 100.' },
      { kind: 'text', text: 'Use the long ones to see whether you improve. An average of 5 moves a lot from one minute to the next. An average of 100 moves only when you do.' },
      { kind: 'rule', text: 'Compare hundreds with hundreds.' }
    ],
    related: ['find-one-thing', 'competition-rules'],
    sources: [SOURCES.rules]
  },
  {
    id: 'find-one-thing', topic: 'practice', title: 'Read your solves for one thing to fix',
    line: 'Find where your time goes before you decide what to practise.',
    blocks: [
      { kind: 'text', text: 'From inside a solve you cannot feel your stops. Half a second of looking feels like nothing. That is why it helps to read solves afterwards, turn by turn.' },
      { kind: 'steps', heading: 'Ten solves are enough to start', steps: [
        'Take ten normal solves, not your best ones.',
        'In each one, find the longest moment with no turn.',
        'Note where it was: after the cross, between two pairs, before the top, before the last step, or before the last turn.',
        'Count. The place that comes up most is your one thing.'
      ] },
      { kind: 'text', heading: 'From place to drill', text: 'After the cross: plan the first pair in inspection. Between pairs: slow solves and pair tracking. Before the top or the last step: name cases without solving them. Inside an algorithm: drill that case.' },
      { kind: 'text', text: 'With a smart cube the app has the time of every turn, so it finds the stops for you. Browse shows each saved solve step by step. Without one, film your hands and look for the still moments.' },
      { kind: 'text', text: 'Stay with one thing for two weeks. Then read ten new solves and see whether it is still the most common place.' },
      { kind: 'rule', text: 'Fix the most common stop, not the most annoying one.' }
    ],
    drills: [{ trainer: 'pair-tracking' }, { trainer: 'cross-plan' }, { trainer: 'cases' }], related: ['stop-less', 'split-a-session', 'averages'],
    sources: [SOURCES.audit, SOURCES.slowSolves]
  },
  {
    id: 'competition-rules', topic: 'practice', title: 'Competition rules that cost solves',
    line: 'Avoid the penalties that have nothing to do with how well you solve.',
    blocks: [
      { kind: 'steps', heading: 'Before the solve', steps: [
        'You have less than 15 seconds to look and start. The judge calls out at 8 and at 12.',
        'Starting at 15 seconds or later adds two seconds. At 17 or later the solve is a DNF.',
        'Do not turn any side while you look. One turn is a DNF.',
        'Put the cube down on the mat, not on the timer, and do not touch it while you start. Each of those adds two seconds.'
      ] },
      { kind: 'steps', heading: 'After the solve', steps: [
        'Let go of the cube, then stop the timer with both hands flat, palms down.',
        'Do not touch the cube until the judge has looked at it. A touch adds two seconds. A turn is a DNF.',
        'Do not reset the timer before both of you have signed.'
      ] },
      { kind: 'text', heading: 'Almost solved', text: 'A side that is turned more than 45 degrees counts as one turn missing. One turn missing adds two seconds. More than one is a DNF. So finish the last top turn fully before you let go.' },
      { kind: 'text', heading: 'Bring another cube', text: 'Cubes with electronics are not allowed, so a smart cube stays at home. Practise with your competition cube in the weeks before.' },
      { kind: 'text', text: 'Penalties add up, so two mistakes cost four seconds. Rules change, so read the current text before you go.' },
      { kind: 'rule', text: 'Finish the last turn, let go, then stop the timer.' }
    ],
    drills: [{ trainer: 'cross-plan' }], related: ['plan-the-cross', 'averages', 'last-turn'],
    sources: [SOURCES.rules]
  }
]
