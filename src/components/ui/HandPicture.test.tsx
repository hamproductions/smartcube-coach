import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { cubedexRecords } from '../train/cases/catalogue'
import { cmllCases, collCases, eollCases, ollCases, pllCases } from '../../domain/algorithmCatalogue'
import { f2lCatalogue } from '../../domain/f2lCatalogue'
import { handsFor, type Motion } from '../../domain/hands/fingerTricks'
import { HandPicture } from './HandPicture'

const every = [...ollCases, ...pllCases, ...collCases, ...cmllCases, ...eollCases, ...f2lCatalogue, ...(['ZBLL', 'OLLCP', 'WVLS', 'VHLS', 'ZBLS', 'L6E-EO', 'L6E-EOLR'] as const).flatMap((set) => cubedexRecords(set))]
/** One of each picture there is. */
const different = new Map<string, Motion>(every.flatMap(({ algorithm }) => handsFor(algorithm).motions.map((motion) => [JSON.stringify([motion.move, motion.hand, motion.parts, motion.isBackwards, motion.isAnyOrder]), motion] as const)))

describe('the hand\'s next move', () => {
  it('draws every double turn as two and every single one as one, for all sides and all sets', () => {
    for (const motion of different.values()) {
      const { container, unmount } = render(<HandPicture motions={[motion]} />)
      const heads = [...container.querySelectorAll('[data-head]')].map((head) => head.getAttribute('transform'))
      expect(new Set(heads).size, motion.move).toBe(motion.move.includes('2') ? 2 : 1)
      unmount()
    }
    expect([...different.values()].some(({ move }) => move === 'B2')).toBe(true)
  })

  it('never gives a double turn of a layer to one finger, unless a solver is written down doing so', () => {
    const alone = every.flatMap(({ algorithm }) => handsFor(algorithm).motions.filter(({ move, parts, isWritten }) => move.includes('2') && !/^[xyz]/.test(move) && parts.length === 1 && parts[0] !== 'wrist' && !isWritten).map(({ move }) => `${move} in ${algorithm}`))
    expect(alone).toEqual([])
  })
})
