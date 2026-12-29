import type { ReactNode } from 'react'
import { css } from 'styled-system/css'
import { LOOKS, patternsOf, type Look, type PllView, type Relation, type SideKind, type Sticker } from '../../../sheets/skillPll'
import { AlgText } from '../../ui/AlgText'
import { HEX, type ColorScheme } from '../../ui/LastLayerDiagram'
import { CueMark, TwoSides } from './TwoSides'

export type Side = 'see' | 'turn'
export type Solution = { turns: string; topTurns: Record<string, string> }
type BoardProps = { side: Side; scheme: ColorScheme; solutions: Map<string, Solution>; only?: Look; paper?: boolean }

const LIT_STICKERS: Record<SideKind, number[]> = { bar: [0, 1, 2], lights: [0, 2], 'block-left': [0, 1], 'block-right': [1, 2], none: [] }
const KIND_WORDS: Record<SideKind, string> = { bar: 'solid bar', lights: 'headlights', 'block-left': 'block on the left', 'block-right': 'block on the right', none: 'nothing' }
const LOOK_PICTURES: Record<Look, string> = { bar: 'bar none', 'two-lights': 'lights lights', 'one-lights': 'lights none', 'two-blocks': 'block-left block-right', 'one-block': 'block-left none', none: 'none none' }

/** One colour for each family, the same on both sides of the sheet. */
const familyRaw: Record<Look, ReturnType<typeof css.raw>> = {
  bar: css.raw({ bg: 'cube.d', color: 'body' }),
  'two-lights': css.raw({ bg: 'cube.l', color: 'body' }),
  'one-lights': css.raw({ bg: 'cube.r', color: 'cube.u' }),
  'two-blocks': css.raw({ bg: 'cube.b', color: 'cube.u' }),
  'one-block': css.raw({ bg: 'cube.f', color: 'body' }),
  none: css.raw({ bg: 'onBodyDim', color: 'body' })
}

const kinds = (pattern: string) => pattern.split(' ') as [SideKind, SideKind]

function PatternPicture({ pattern, scheme, labelled }: { pattern: string; scheme: ColorScheme; labelled?: boolean }) {
  const [front, right] = kinds(pattern)
  const lit = (kind: SideKind, colour: string) => [0, 1, 2].map((index) => (LIT_STICKERS[kind].includes(index) ? colour : undefined))
  return <TwoSides top={HEX[scheme.U]} fills={[...lit(front, HEX[scheme.F]), ...lit(right, HEX[scheme.R])]} label={labelled ? `Front: ${KIND_WORDS[front]}. Right: ${KIND_WORDS[right]}` : undefined} />
}

function Arrow() {
  return <svg viewBox="0 0 14 20" aria-hidden className={css({ display: 'block', flexShrink: '0', w: '14px', h: '20px', color: 'ink', _print: { w: '2mm', h: '3mm' } })}><path d="M3 3l8 7-8 7" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

/** Both faces take up the same room, so nothing changes place when the sheet is turned. */
export function BothFaces({ side, see, turn }: { side: Side; see: ReactNode; turn: ReactNode }) {
  const face = css.raw({ gridArea: '1 / 1', minW: '0' })
  const away = css.raw({ visibility: 'hidden' })
  return (
    <div className={css({ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', alignItems: 'center' })}>
      <div aria-hidden={side !== 'see'} className={css(face, side !== 'see' && away)}>{see}</div>
      <div aria-hidden={side !== 'turn'} className={css(face, side !== 'turn' && away)}>{turn}</div>
    </div>
  )
}

const letterRaw = css.raw({ fontWeight: 'heavy', fontSize: 'xl', lineHeight: '1.1', letterSpacing: '-0.02em', _print: { fontSize: '10pt', lineHeight: '1' } })

const letterOf = ({ id }: PllView) => id.charAt(4).toUpperCase() + id.slice(5)

function Seen({ view, scheme }: { view: PllView; scheme: ColorScheme }) {
  const colours = ([...view.stickers] as Sticker[]).map((letter) => scheme[letter])
  return (
    <span className={css({ display: 'grid', justifyItems: 'center', gap: '1.5', _print: { gap: '0.6mm' } })}>
      <span className={css({ display: 'block', w: 'full', maxW: '156px', _print: { w: '21mm' } })}>
        <TwoSides top={HEX[scheme.U]} fills={colours.map((colour) => HEX[colour])} cues={view.cues} label={`Front ${colours.slice(0, 3).join(', ')}. Right ${colours.slice(3).join(', ')}`} />
      </span>
      <strong className={css(letterRaw)}>{letterOf(view)}</strong>
    </span>
  )
}

function Solved({ view, solution }: { view: PllView; solution?: Solution }) {
  const first = solution?.topTurns[view.stickers]
  return (
    <span className={css({ display: 'block', wordSpacing: '0.06em', _print: { fontSize: '7.6pt', lineHeight: '1', wordSpacing: '0.13em' } })}>
      <strong className={css(letterRaw, { mr: '1', _print: { mr: '0.4mm' } })}>{letterOf(view)}</strong>{' '}
      {first && <><span className={css({ mr: '0.5', fontWeight: 'bold', fontSize: 'sm', color: 'turn', _print: { fontSize: '7pt', mr: '0.4mm' } })}>({first})</span>{' '}</>}
      {solution && <AlgText alg={solution.turns} size="15px" printSize="7.6pt" />}
    </span>
  )
}

const screen = {
  band: css.raw({ display: 'flex', flexDirection: { base: 'column', lg: 'row' }, p: '5px', gap: '5px', borderRadius: 'card' }),
  tile: css.raw({ display: 'flex', flexDirection: { base: 'row', lg: 'column' }, alignItems: { base: 'center', lg: 'flex-start' }, justifyContent: { base: 'flex-start', lg: 'center' }, gap: '3', p: '3', flexShrink: '0', w: { lg: '152px' } }),
  picture: css.raw({ w: { base: '96px', lg: 'full' }, flexShrink: '0' }),
  title: css.raw({ fontSize: { base: 'lg', lg: 'md' }, lineHeight: '1.15', fontWeight: 'heavy', letterSpacing: '-0.02em' }),
  body: css.raw({ flex: '1', minW: '0', display: 'flex', flexWrap: 'wrap', alignContent: 'center', columnGap: '6', rowGap: '4', p: '3', bg: 'container', color: 'ink', borderRadius: 'sticker' }),
  group: css.raw({ display: 'flex', flexDirection: { base: 'column', sm: 'row' }, alignItems: 'center', gap: '2.5', minW: '0', w: { base: 'full', sm: 'auto' } }),
  step: css.raw({ display: 'flex', alignItems: 'center', gap: '2.5', flexShrink: '0', '& > span': { w: '104px' }, '& > svg': { transform: { base: 'rotate(90deg)', sm: 'none' } } }),
  views: css.raw({ display: { base: 'grid', sm: 'flex' }, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', flexWrap: 'wrap', gap: '2', w: { base: 'full', sm: 'auto' } }),
  view: css.raw({ w: { sm: '168px' }, p: '1.5' })
}
const page = {
  band: css.raw({ display: 'flex', p: '0.8mm', gap: '0.8mm', borderRadius: '2.4mm', breakInside: 'avoid', printColorAdjust: 'exact' }),
  tile: css.raw({ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '1mm', p: '0.6mm', flexShrink: '0', w: '19mm' }),
  picture: css.raw({ w: 'full' }),
  title: css.raw({ fontSize: '8pt', lineHeight: '1.1', fontWeight: 'heavy', textWrap: 'wrap' }),
  body: css.raw({ flex: '1', minW: '0', display: 'flex', flexWrap: 'wrap', columnGap: '4mm', p: '0.4mm', bg: 'cube.u', color: 'body', borderRadius: '1.8mm', printColorAdjust: 'exact' }),
  group: css.raw({ display: 'flex', alignItems: 'center' }),
  step: css.raw({ display: 'flex', alignItems: 'center', gap: '0.6mm', flexShrink: '0', pr: '0.6mm', '& > span': { w: '18mm' } }),
  views: css.raw({ display: 'flex' }),
  view: css.raw({ w: '28.6mm', h: '14.2mm', px: '0.8mm', overflow: 'hidden', display: 'grid', alignContent: 'center' })
}
const viewWidth = { screen: '176px', paper: '28.6mm' }
/** Two even rows when one row cannot hold them. */
const inRow = (count: number) => (count > 6 ? Math.ceil(count / 2) : count)
const listRaw = css.raw({ listStyle: 'none', m: '0', p: '0' })

export function PllBoard({ side, scheme, solutions, only, paper }: BoardProps) {
  const style = paper ? page : screen
  const cell = (view: PllView) => {
    const see = <Seen view={view} scheme={scheme} />
    const turn = <Solved view={view} solution={solutions.get(view.id)} />
    return <li key={view.stickers} className={css(listRaw, style.view)}>{paper ? (side === 'see' ? see : turn) : <BothFaces side={side} see={see} turn={turn} />}</li>
  }
  return (
    <div className={css({ display: 'grid', gap: '3', _print: { gap: '1.4mm' } })}>
      {LOOKS.filter((look) => !only || look.id === only).map((look) => {
        const patterns = patternsOf(look.id)
        // One view needs no more questions, and a family with one pattern goes straight to the marks.
        const asked = patterns.length > 1 ? patterns.filter((group) => group.views.length > 1) : []
        const direct = patterns.filter((group) => !asked.includes(group)).flatMap((group) => group.views)
        return (
          <section key={look.id} aria-label={look.title} className={css(style.band, familyRaw[look.id])}>
            <div className={css(style.tile)}>
              <span className={css(style.picture)}><PatternPicture pattern={LOOK_PICTURES[look.id]} scheme={scheme} /></span>
              <h2 className={css(style.title)}>{look.title}</h2>
            </div>
            <div className={css(style.body)}>
              {asked.map((group) => (
                <div key={group.pattern} className={css(style.group)}>
                  <div className={css(style.step)}><span><PatternPicture pattern={group.pattern} scheme={scheme} labelled /></span><Arrow /></div>
                  <ul className={css(listRaw, style.views)}>{group.views.map(cell)}</ul>
                </div>
              ))}
              {direct.length > 0 && <ul className={css(listRaw, style.views, { flexWrap: 'wrap' })} style={{ maxWidth: `calc(${viewWidth[paper ? 'paper' : 'screen']} * ${inRow(direct.length)})` }}>{direct.map(cell)}</ul>}
            </div>
          </section>
        )
      })}
    </div>
  )
}

export function FamilyPicker({ only, onPick, scheme }: { only?: Look; onPick: (look: Look | undefined) => void; scheme: ColorScheme }) {
  return (
    <div role="group" aria-label="What do you see first?" className={css({ display: 'grid', gridTemplateColumns: { base: 'repeat(3, minmax(0, 1fr))', sm: 'repeat(6, minmax(0, 1fr))' }, gap: '2', lg: { display: 'none' }, _print: { display: 'none' } })}>
      {LOOKS.map((look) => (
        <button key={look.id} type="button" aria-pressed={only === look.id} onClick={() => onPick(only === look.id ? undefined : look.id)} className={css(familyRaw[look.id], {
          display: 'flex', flexDirection: 'column', gap: '1.5', p: '2', minH: '44px', borderRadius: 'sticker', textAlign: 'left', cursor: 'pointer', fontSize: 'sm', fontWeight: 'bold', lineHeight: '1.15',
          _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' }
        }, only === look.id && { boxShadow: '0 0 0 3px {colors.ink}' })}>
          <PatternPicture pattern={LOOK_PICTURES[look.id]} scheme={scheme} />{look.title}
        </button>
      ))}
    </div>
  )
}

const MARKS: Array<{ relation: Relation; words: string }> = [{ relation: 'match', words: 'match' }, { relation: 'opposite', words: 'opposite' }, { relation: 'neighbours', words: 'neither' }]
const legendRaw = css.raw({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: '5', rowGap: '1', fontSize: 'sm', lineHeight: '1.45', _print: { fontSize: '8pt', columnGap: '4mm', lineHeight: '1.2' } })

/** What to do on this side, in the order it is read. */
export function Legend({ side, own }: { side: Side; own: boolean }) {
  if (side === 'turn') return <p className={css(legendRaw)}><span>Each case is in the same place as on side one. Do the top turn in brackets first, then the algorithm.</span>{own && <span className={css({ _print: { display: 'none' } })}>If your solves show that you use your own algorithm, that one is shown here.</span>}</p>
  return (
    <p className={css(legendRaw)}>
      <span>Find the family, follow the arrow, then compare the marked stickers:</span>
      {MARKS.map(({ relation, words }) => <span key={relation} className={css({ display: 'inline-flex', alignItems: 'center', gap: '1.5', fontWeight: 'semibold', _print: { gap: '1mm' } })}><svg viewBox="0 0 24 24" aria-hidden className={css({ w: '24px', h: '24px', bg: 'cube.f', borderRadius: '6px', printColorAdjust: 'exact', _print: { w: '4mm', h: '4mm', borderRadius: '1mm' } })}><CueMark relation={relation} at={[12, 12]} /></svg>{words}</span>)}
    </p>
  )
}
