import { css, cx } from 'styled-system/css'
import type { AlgorithmRecord } from '../../../domain/models'
import { caseTitle } from '../../../domain/caseTitle'
import type { GuideBlock, Played } from '../../../knowledge/types'
import { CasePicture } from '../../ui/CaseTag'
import { card } from '../../ui/Page'
import { caseHref } from '../cases/CaseTiles'
import { caseHeading, findCase } from '../cases/library'
import { linkCardRaw, plainList } from '../look'
import { TurnPlayer } from './TurnPlayer'

const heading = css({ fontSize: { base: 'lg', md: 'xl' }, lineHeight: '1.2', fontWeight: 'bold', letterSpacing: '-0.02em', textWrap: 'balance' })
const prose = css({ fontSize: 'md', lineHeight: '1.6', textWrap: 'pretty' })
const stack = css({ display: 'flex', flexDirection: 'column', gap: '3', minW: '0' })

const Heading = ({ text }: { text?: string }) => (text ? <h2 className={heading}>{text}</h2> : null)

function Text({ text }: { text: string }) {
  return <>{text.split(/\n{2,}/).map((part, index) => <p key={index} className={prose}>{part}</p>)}</>
}

function Steps({ steps }: { steps: string[] }) {
  return (
    <ol className={css(plainList, { display: 'flex', flexDirection: 'column', gap: '3' })}>
      {steps.map((step, index) => (
        <li key={index} className={css({ display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr)', gap: '3', alignItems: 'start' })}>
          <span aria-hidden className={css({ display: 'grid', placeItems: 'center', w: '8', h: '8', borderRadius: 'control', bg: 'body', color: 'onBody', fontSize: 'sm', fontWeight: 'bold', fontVariantNumeric: 'tabular-nums', _print: { bg: 'transparent', color: 'ink' } })}>{index + 1}</span>
          <p className={cx(prose, css({ pt: '0.5' }))}>{step}</p>
        </li>
      ))}
    </ol>
  )
}

function Cases({ cases, stored }: { cases: Array<{ id: string; note?: string }>; stored: AlgorithmRecord[] }) {
  const known = cases.flatMap((entry) => { const record = findCase(entry.id, stored); return record ? [{ ...entry, record }] : [] })
  const noted = known.some((entry) => entry.note)
  return (
    <ul className={css(plainList, { display: 'grid', gap: '2', gridTemplateColumns: noted ? { base: '1fr', sm: 'repeat(2, minmax(0, 1fr))' } : 'repeat(auto-fill, minmax(104px, 1fr))' })}>
      {known.map(({ id, note, record }) => (
        <li key={id} className={css({ display: 'grid' })}>
          <a href={caseHref(id)} aria-label={[caseHeading(record), note].filter(Boolean).join('. ')} className={css(linkCardRaw, noted ? { alignItems: 'center', gap: '3', p: '2.5' } : { flexDirection: 'column', alignItems: 'center', gap: '2', px: '1.5', py: '2.5' })}>
            <CasePicture record={record} size={noted ? 72 : 84} silent />
            <span className={css({ display: 'flex', flexDirection: 'column', gap: '0.5', fontSize: 'sm', lineHeight: '1.4', minW: '0', textAlign: noted ? 'left' : 'center' })}>
              {caseTitle(record.name) && <span className={css({ fontWeight: 'semibold' })}>{caseTitle(record.name)}</span>}
              {note && <span className={css({ color: 'inkVariant' })}>{note}</span>}
            </span>
          </a>
        </li>
      ))}
    </ul>
  )
}

const shown = cx(card, css({ p: { base: '3.5', md: '5' }, m: '0', display: 'flex', flexDirection: 'column', gap: '4', minW: '0' }))
const caption = css({ fontSize: 'md', lineHeight: '1.5', textWrap: 'pretty' })

function Play({ setup, moves, note }: Played) {
  return (
    <figure className={shown}>
      <figcaption className={caption}>{note}</figcaption>
      <TurnPlayer setup={setup} moves={moves} name={note} />
    </figure>
  )
}

function Compare({ before, after }: Extract<GuideBlock, { kind: 'compare' }>) {
  return (
    <div className={css({ display: 'grid', gap: '3', gridTemplateColumns: { base: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } })}>
      {[before, after].map((side) => (
        <figure key={side.title} className={cx(shown, css({ justifyContent: 'space-between' }))}>
          <figcaption className={css({ display: 'flex', flexDirection: 'column', gap: '1' })}>
            <h3 className={css({ fontSize: 'md', fontWeight: 'bold', lineHeight: '1.3' })}>{side.title}</h3>
            <span className={css({ fontSize: 'sm', lineHeight: '1.5' })}>{side.note}</span>
          </figcaption>
          <TurnPlayer setup={side.setup} moves={side.moves} name={side.title} />
        </figure>
      ))}
    </div>
  )
}

export function Block({ block, stored }: { block: GuideBlock; stored: AlgorithmRecord[] }) {
  if (block.kind === 'rule') {
    return <p className={css({ bg: 'body', color: 'onBody', borderRadius: 'card', px: { base: '4', md: '6' }, py: { base: '4', md: '5' }, fontSize: { base: 'lg', md: 'xl' }, fontWeight: 'bold', lineHeight: '1.3', letterSpacing: '-0.01em', textWrap: 'balance', _print: { bg: 'transparent', color: 'ink', px: '0' } })}>{block.text}</p>
  }
  return (
    <section className={stack}>
      <Heading text={block.heading} />
      {block.kind === 'text' && <Text text={block.text} />}
      {block.kind === 'steps' && <Steps steps={block.steps} />}
      {block.kind === 'cases' && <Cases cases={block.cases} stored={stored} />}
      {block.kind === 'play' && <Play setup={block.setup} moves={block.moves} note={block.note} />}
      {block.kind === 'compare' && <Compare {...block} />}
    </section>
  )
}
