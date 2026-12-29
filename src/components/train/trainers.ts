export type TrainerInfo = {
  id: string
  name: string
  purpose: string
  /** Where it is found: on Train itself, or in one of the groups behind More. */
  kind: 'cases-now' | 'cube' | 'eyes' | 'cases'
  /** Nine stickers that stand for it, row by row. */
  face: string
  /** Cheat sheets that go with it, ids from `SHEETS`. */
  sheets?: string[]
}

export const TRAINERS: TrainerInfo[] = [
  { id: 'cross-goal', kind: 'cube', name: 'Cross to pairs', purpose: 'Solve a scramble up to the cross, or the cross plus up to four pairs, against the clock.', face: '.w.www.ww', sheets: ['cross'] },
  { id: 'cross-plan', kind: 'cases-now', name: 'Cross in one go', purpose: 'Plan the whole cross on the screen. It is hidden as soon as you make your first turn.', face: '.w.www.w.', sheets: ['cross'] },
  { id: 'cross-write', kind: 'eyes', name: 'Write down a cross', purpose: 'Read a scramble and type or tap the whole cross.', face: '.w.www.w.', sheets: ['cross'] },
  { id: 'pairs', kind: 'cases-now', name: 'Easy pairs first', purpose: 'Four pairs on a finished cross. Take the ones with both pieces on top before the stuck ones.', face: '...gg.gg.', sheets: ['f2l'] },
  { id: 'held-still', kind: 'cases-now', name: 'Pairs without rotations', purpose: 'Solve pairs without rotating the cube, even when you normally would. Needs a cube with a gyroscope.', face: '...ggogg.', sheets: ['f2l', 'inserts'] },
  { id: 'f2l-cube', kind: 'cases-now', name: 'F2L cases', purpose: 'Solve the F2L case on the screen with your cube.', face: '...gggggg', sheets: ['f2l'] },
  { id: 'free-pair', kind: 'cube', name: 'Free pair', purpose: 'Pick the finish that solves one pair and leaves another free.', face: '..gggoggo', sheets: ['inserts'] },
  { id: 'cases', kind: 'cases-now', name: 'Algorithm cases', purpose: 'Solve the case on the screen with your cube, then go on to the next.', face: '.y.yyy.yy', sheets: ['oll', 'pll'] },
  { id: 'time-attack', kind: 'cube', name: 'Target times', purpose: 'Run a set of cases back to back against a target time for each.', face: 'yyyyyyyyy', sheets: ['oll', 'pll'] },
  { id: 'pair-tracking', kind: 'eyes', name: 'Pair tracking', purpose: 'Follow an F2L pair through a sequence of turns and say where it ends up.', face: '..w..g...' },
  { id: 'piece-tracking', kind: 'eyes', name: 'Piece tracking', purpose: 'Follow one edge through a sequence of turns.', face: '.r.......' },
  { id: 'edge-orientation', kind: 'eyes', name: 'Edge orientation', purpose: 'Tell whether an edge is oriented after a sequence of turns.', face: '.y...y...' },
  { id: 'hidden-colours', kind: 'eyes', name: 'Hidden colours', purpose: 'Work out the sticker you cannot see from the ones you can.', face: 'wgr......' },
  { id: 'pacer', kind: 'cube', name: 'Turn pacer', purpose: 'Turn to a metronome to build a steady, even turning speed.', face: 'b.b.b.b.b', sheets: ['triggers'] },
  { id: 'checklist', kind: 'eyes', name: 'Solve checklist', purpose: 'Slow, untimed solves with a checklist before and after each one.', face: 'g..g..g..' },
  { id: 'blindfold', kind: 'eyes', name: 'Memo', purpose: 'Memorise a scramble, then solve it blind on the cube or type the memo.', face: '.........' },
  { id: 'case-list', kind: 'cases', name: 'Edit cases and their history', purpose: 'Change algorithms, mark cases as learned and see how each one went.', face: 'y.y.y.y.y' }
]

export function trainerById(id: string | undefined) {
  return TRAINERS.find((trainer) => trainer.id === id)
}

/** The set that goes with a stage of the last layer, for links that open Train on it. */
export const lastLayerSet = (stage = '') => /^(OLL|PLL)/i.exec(stage)?.[1].toUpperCase()
