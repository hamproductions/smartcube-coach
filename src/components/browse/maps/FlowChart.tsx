import { useState } from 'react'
import { css } from 'styled-system/css'
import { caseInWords, caseTitle } from '../../../domain/caseTitle'
import type { AlgorithmRecord } from '../../../domain/models'
import { SheetPicture } from '../../sheets/algorithms/SheetPicture'
import { Face } from '../../ui/Face'
import { useColourScheme } from '../../ui/useColourScheme'
import { caseHref } from '../cases/CaseTiles'
import { linkCardRaw, plainList } from '../look'
import { casesUnder, isQuestion, type Answer, type Question } from './flow'
import { useLinks, type Link } from './useLinks'
import type { MapData } from './useMap'

const nodeOf = (path: string[]) => `flow-${path.join('.') || 'start'}`
const shownUnder = (question: Question, open: string | undefined) => (open && question.answers.some((answer) => answer.id === open) ? question.answers.filter((answer) => answer.id === open) : question.answers)

function linksOf(question: Question, path: string[], open: string[]): Link[] {
  return shownUnder(question, open[path.length]).flatMap((answer) => {
    const here = [...path, answer.id]
    const chosen = open[path.length] === answer.id
    return [
      { id: nodeOf(here), from: nodeOf(path), to: nodeOf(here), colour: chosen ? 'var(--on)' : 'var(--off)', width: chosen ? 6 : 4 },
      ...(isQuestion(answer.next) ? linksOf(answer.next, here, open) : [{ id: `${nodeOf(here)}-cases`, from: nodeOf(here), to: `${nodeOf(here)}-cases`, colour: chosen ? 'var(--on)' : 'var(--off)', width: chosen ? 6 : 4 }])
    ]
  })
}

const answerCard = css({
  display: 'flex', alignItems: 'center', gap: '3', w: { base: 'full', lg: '236px' }, minH: '64px', p: '2.5', pr: '4', bg: 'container', color: 'ink', borderRadius: 'sticker', borderWidth: '3px', borderColor: 'transparent',
  textAlign: 'left', fontSize: 'sm', fontWeight: 'semibold', lineHeight: '1.25', cursor: 'pointer', _hover: { borderColor: 'outline' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' },
  '&[aria-pressed=true]': { borderColor: 'ink' }
})
const ask = css({ fontSize: { base: 'md', lg: 'lg' }, fontWeight: 'bold', lineHeight: '1.25' })
/** On a phone the tree is a list that steps in, with the line of each step at its left. */
const branch = css(plainList, { display: 'flex', flexDirection: 'column', gap: { base: '4', lg: '3' }, minW: '0', flex: '1', borderLeftWidth: { base: '4px', lg: '0' }, borderColor: 'floating', pl: { base: '3', lg: '0' }, ml: { base: '5', lg: '0' } })

export function FlowChart({ data }: { data: MapData }) {
  const [open, setOpen] = useState<string[]>([])
  const scheme = useColourScheme()
  const { box, drawn } = useLinks(linksOf(data.flow, [], open), true)

  const cases = (records: AlgorithmRecord[], path: string[]) => (
    <ul data-node={`${nodeOf(path)}-cases`} aria-label="Cases" className={css(plainList, { display: 'flex', flexWrap: 'wrap', gap: '4px', p: '5px', bg: 'body', borderRadius: 'sticker', w: 'fit-content', maxW: 'full' })}>
      {records.map((record) => (
        <li key={record.id}>
          <a href={caseHref(record.id)} aria-label={caseInWords(record)} className={css(linkCardRaw, { flexDirection: 'column', alignItems: 'center', gap: '1', w: '88px', h: 'full', p: '1.5', borderRadius: '9px', fontSize: 'xs', fontWeight: 'semibold', lineHeight: '1.15', textAlign: 'center' })}>
            <SheetPicture record={record} scheme={scheme} arrows={data.arrows.get(record.id)} size={64} label="" />
            {(record.set === 'OLL' || record.set === 'PLL') && caseTitle(record.name)}
          </a>
        </li>
      ))}
    </ul>
  )

  const answers = (question: Question, path: string[]) => (
    <ul aria-label={question.ask} className={branch}>
      {path.length > 0 && <li className={ask}>{question.ask}</li>}
      {shownUnder(question, open[path.length]).map((answer) => <li key={answer.id} className={css({ display: 'flex', flexDirection: { base: 'column', lg: 'row' }, alignItems: { base: 'stretch', lg: 'center' }, gap: { base: '3', lg: '12' } })}>{row(answer, [...path, answer.id])}</li>)}
    </ul>
  )

  const row = (answer: Answer, path: string[]) => {
    const at = path.length - 1
    const count = casesUnder(answer.next).length
    return (
      <>
        <button type="button" data-node={nodeOf(path)} aria-pressed={open[at] === answer.id} onClick={() => setOpen(open[at] === answer.id ? open.slice(0, at) : path)} className={answerCard}>
          {answer.top ? <Face stickers={answer.top} size={52} /> : answer.like && <SheetPicture record={answer.like} scheme={scheme} size={56} label="" />}
          <span>{answer.title}<span className={css({ display: 'block', fontWeight: 'normal', color: 'inkVariant' })}>{count} {count === 1 ? 'case' : 'cases'}</span></span>
        </button>
        {isQuestion(answer.next) ? answers(answer.next, path) : <div className={css({ minW: '0', flex: { lg: '1' }, ml: { base: '5', lg: '0' } })}>{cases(answer.next, path)}</div>}
      </>
    )
  }

  return (
    <div ref={box} className={css({ position: 'relative', display: 'flex', flexDirection: 'column', gap: '6', '--on': '{colors.ink}', '--off': '{colors.floating}' })}>
      <svg aria-hidden className={css({ position: 'absolute', inset: '0', w: 'full', h: 'full', pointerEvents: 'none', display: { base: 'none', lg: 'block' } })}>
        {drawn.map((link) => <path key={link.id} d={link.path} fill="none" stroke={link.colour} strokeWidth={link.width} strokeLinecap="round" />)}
      </svg>
      <div className={css({ position: 'relative', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4' })}>
        <p data-node={nodeOf([])} className={css({ px: '5', py: '4', bg: 'body', color: 'onBody', borderRadius: 'sticker', fontSize: { base: 'lg', md: 'xl' }, lineHeight: '1.2', fontWeight: 'bold' })}>{data.flow.ask}</p>
        {open.length > 0 && <button type="button" onClick={() => setOpen([])} className={css({ minH: '44px', fontSize: 'sm', fontWeight: 'semibold', textDecoration: 'underline', textUnderlineOffset: '3px', cursor: 'pointer', _focusVisible: { outline: '3px solid', outlineColor: 'ink' } })}>Show every answer</button>}
      </div>
      <div className={css({ position: 'relative' })}>{answers(data.flow, [])}</div>
    </div>
  )
}
