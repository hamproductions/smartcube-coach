export type SheetGroup = 'Cross' | 'F2L' | 'Last layer' | 'Hands'

export type SheetInfo = {
  id: string
  group: SheetGroup
  title: string
  /** What the sheet answers, in one sentence. */
  line: string
  /** Nine stickers that stand for it, row by row. */
  face: string
}

export const SHEET_GROUPS: SheetGroup[] = ['Cross', 'F2L', 'Last layer', 'Hands']

export const SHEETS: SheetInfo[] = [
  { id: 'cross', group: 'Cross', title: 'Cross edges', line: 'Where a cross edge sits, and the turns that bring it home.', face: '.w.www.w.' },
  { id: 'f2l', group: 'F2L', title: 'F2L pairs', line: 'Every pair, one solution per slot.', face: '...gggggg' },
  { id: 'inserts', group: 'F2L', title: 'What each insert moves', line: 'Which top pieces an insert leaves alone, so the next pair survives.', face: '..gggoggo' },
  { id: 'oll', group: 'Last layer', title: 'OLL', line: 'Every top pattern, grouped by shape.', face: '.y.yyy.yy' },
  { id: 'pll', group: 'Last layer', title: 'PLL', line: 'Every last step, with arrows for what moves.', face: 'yyyyyyyyy' },
  { id: 'pll-two-sides', group: 'Last layer', title: 'PLL from two sides', line: 'Name the case from the front and right without turning the top.', face: 'ggbyyyyyy' },
  { id: 'coll', group: 'Last layer', title: 'COLL', line: 'Solve all corners at once when the top cross is already there.', face: 'yyyyyy.yy' },
  { id: 'winter', group: 'Last layer', title: 'Winter variation', line: 'Put in the last pair and leave the top finished.', face: '.yyyyy.yg' },
  { id: 'triggers', group: 'Hands', title: 'Triggers', line: 'The short runs most algorithms are built from.', face: 'b.b.b.b.b' }
]

export const sheetById = (id: string | undefined) => SHEETS.find((sheet) => sheet.id === id)
