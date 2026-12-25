import { useMemo, useState } from 'react'
import { css } from 'styled-system/css'
import type { Relatives } from '../../../domain/caseRelatives'
import { caseInWords, caseTitle } from '../../../domain/caseTitle'
import type { AlgorithmRecord } from '../../../domain/models'
import type { AlgorithmGroup } from '../../../sheets/algorithmGroups'
import { drillCases } from '../../sheets/algorithms/useAlgorithmSheet'
import { SheetPicture } from '../../sheets/algorithms/SheetPicture'
import { AlgText } from '../../ui/AlgText'
import { HEX } from '../../ui/LastLayerDiagram'
import { primaryButton, secondaryButton } from '../../ui/Page'
import { useColourScheme } from '../../ui/useColourScheme'
import { caseHref } from '../cases/CaseTiles'
import { noPrint, plainList } from '../look'
import { useLinks, type Link } from './useLinks'
import type { MapData } from './useMap'

const FAMILY = [HEX.yellow, HEX.green, HEX.orange, HEX.blue, HEX.red]
const LIGHT = [HEX.yellow, HEX.green, HEX.orange]
const TIES = {
  mirror: { label: 'Mirror', colour: HEX.green, ink: '#101114' },
  backwards: { label: 'Backwards', colour: HEX.orange, ink: '#101114' },
  both: { label: 'Mirror and backwards', colour: HEX.green, ink: '#101114' },
  start: { label: 'Same start', colour: HEX.blue, ink: '#ffffff' }
} as const
type Tie = keyof typeof TIES

/** Above this many cases the middle would start out of sight. */
const LONG = 30

type Family = AlgorithmGroup & { colour: string }

const tieOf = (id: string, relatives: Relatives | undefined): Tie | undefined =>
  !relatives ? undefined : relatives.mirror === id && relatives.backwards === id ? 'both' : relatives.mirror === id ? 'mirror' : relatives.backwards === id ? 'backwards' : relatives.start.includes(id) ? 'start' : undefined

/** Two sides of about the same length, with the families kept in order. */
function halves(families: Family[]): [Family[], Family[]] {
  const total = families.reduce((sum, family) => sum + family.records.length + 3, 0)
  let seen = 0
  const at = families.findIndex((family) => (seen += family.records.length + 3) >= total / 2) + 1
  return [families.slice(0, at), families.slice(at)]
}

const tile = css({
  position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1', minW: '76px', w: '88px', h: 'full', p: '1.5', pb: '2', borderRadius: 'control', bg: 'container', color: 'ink',
  borderWidth: '3px', borderColor: 'transparent', fontSize: 'xs', fontWeight: 'semibold', lineHeight: '1.15', cursor: 'pointer', transition: 'border-color 120ms, transform 120ms',
  _hover: { borderColor: 'outline' }, _active: { transform: 'scale(0.96)' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' },
  '&[aria-pressed=true]': { borderColor: 'ink' }, '&[data-far]': { bg: 'surface', '& > *': { opacity: '0.3' }, _hover: { '& > *': { opacity: '1' } }, _focusVisible: { '& > *': { opacity: '1' } } }
})

export function MindMap({ title, data }: { title: string; data: MapData }) {
  const { groups, arrows, relatives } = data
  const [chosenId, setChosen] = useState<string>()
  const scheme = useColourScheme()
  const families = useMemo(() => groups.map((group, index): Family => ({ ...group, colour: FAMILY[index % FAMILY.length] })), [groups])
  const byId = useMemo(() => new Map(groups.flatMap((group) => group.records).map((record) => [record.id, record])), [groups])
  const [left, right] = halves(families)
  const chosen = chosenId ? byId.get(chosenId) : undefined
  const ties = chosenId ? relatives.get(chosenId) : undefined

  const links: Link[] = chosen
    ? [
        { id: 'chosen', from: 'hub', to: chosen.id, colour: 'currentColor', width: 7 },
        ...[...byId.keys()].flatMap((id) => { const tie = id === chosen.id ? undefined : tieOf(id, ties); return tie ? [{ id: `tie-${id}`, from: 'hub', to: id, colour: TIES[tie].colour, width: 6 }] : [] })
      ]
    : families.map((family) => ({ id: family.id, from: 'hub', to: `family-${family.id}`, colour: family.colour, width: 10 }))
  const { box, drawn } = useLinks(links, true)

  const side = (list: Family[], end: boolean) => (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: { base: '6', lg: '8' } }, end && { lg: { alignItems: 'flex-end' } })}>
      {list.map((family) => (
        <section key={family.id} aria-labelledby={`family-${family.id}`} className={css({ display: 'flex', flexDirection: 'column', gap: '2', pl: { base: '3', lg: '0' }, borderLeftWidth: { base: '6px', lg: '0' }, borderColor: 'var(--family)' }, end && { lg: { alignItems: 'flex-end' } })} style={{ '--family': family.colour } as React.CSSProperties}>
          <h2 id={`family-${family.id}`} data-node={`family-${family.id}`} className={css({ alignSelf: 'flex-start', px: '3.5', py: '2', borderRadius: 'control', bg: 'var(--family)', fontSize: 'md', lineHeight: '1.2', fontWeight: 'bold' }, end && { lg: { alignSelf: 'flex-end' } })} style={{ color: LIGHT.includes(family.colour) ? '#101114' : '#ffffff' }}>{family.title}</h2>
          <ul className={css(plainList, { display: 'flex', flexWrap: 'wrap', gap: '1.5' }, end && { lg: { justifyContent: 'flex-end' } })}>
            {family.records.map((record) => {
              const tie = record.id === chosenId ? undefined : tieOf(record.id, ties)
              const name = caseTitle(record.name)
              return (
                <li key={record.id}>
                  <button type="button" data-node={record.id} data-far={chosen && record.id !== chosenId && !tie ? '' : undefined} aria-pressed={record.id === chosenId} aria-label={[caseInWords(record), tie && TIES[tie].label].filter(Boolean).join(', ')} onClick={() => setChosen(record.id === chosenId ? undefined : record.id)} className={tile} style={tie ? { borderColor: TIES[tie].colour } : undefined}>
                    <SheetPicture record={record} scheme={scheme} arrows={arrows.get(record.id)} size={66} label="" />
                    {record.set !== 'F2L' && record.set !== 'WVLS' && record.set !== 'COLL' && name && <span>{name}</span>}
                    {tie && <span className={css({ position: 'absolute', zIndex: '1', top: '-15px', left: '50%', transform: 'translateX(-50%)', px: '2', py: '0.5', borderRadius: '6px', fontSize: 'xs', fontWeight: 'bold', whiteSpace: 'nowrap' })} style={{ background: TIES[tie].colour, color: TIES[tie].ink }}>{TIES[tie].label}</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )

  return (
    <div ref={box} className={css({ position: 'relative', display: 'grid', gap: { base: '6', lg: '16' }, gridTemplateColumns: { base: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 300px minmax(0, 1fr)' }, alignItems: 'center' })}>
      <svg aria-hidden className={css({ position: 'absolute', inset: '0', w: 'full', h: 'full', color: 'ink', pointerEvents: 'none', display: { base: 'none', lg: 'block' } })}>
        {drawn.map((link) => <path key={link.id} d={link.path} fill="none" stroke={link.colour} strokeWidth={link.width} strokeLinecap="round" />)}
      </svg>
      <div className={css({ position: 'relative', order: { base: '2', lg: '1' } })}>{side(left, true)}</div>
      <div data-node="hub" className={css({ order: { base: '1', lg: '2' }, position: { base: 'relative', lg: 'sticky' }, top: { base: '2', lg: '6' }, alignSelf: { base: 'start', lg: 'center' }, zIndex: '2', bg: 'body', color: 'onBody', borderRadius: 'card', p: { base: '3', lg: '5' } }, chosen && { position: 'sticky' }, byId.size > LONG && { alignSelf: 'start' })}>
        {chosen ? <Chosen record={chosen} ties={ties} byId={byId} data={data} onPick={setChosen} /> : (
          <div className={css({ display: 'flex', flexDirection: 'column', gap: '2', py: { lg: '8' }, textAlign: 'center' })}>
            <strong className={css({ fontSize: { base: '40px', lg: '56px' }, lineHeight: '1', fontWeight: 'heavy', letterSpacing: '-0.03em' })}>{title}</strong>
            <span className={css({ fontSize: 'md', lineHeight: '1.4', color: 'onBodyDim' })}>Tap a case. Its relatives light up.</span>
          </div>
        )}
      </div>
      <div className={css({ position: 'relative', order: '3' })}>{side(right, false)}</div>
    </div>
  )
}

const relativeKey = css({ display: 'flex', alignItems: 'center', gap: '3', w: 'full', minH: '44px', p: '1.5', pr: '3', borderRadius: 'control', bg: 'key', color: 'onBody', textAlign: 'left', cursor: 'pointer', fontSize: 'sm', lineHeight: '1.3', _hover: { bg: '#3a3e46' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' } })
const START_SHOWN = 4

function Chosen({ record, ties, byId, data, onPick }: { record: AlgorithmRecord; ties?: Relatives; byId: Map<string, AlgorithmRecord>; data: MapData; onPick: (id: string | undefined) => void }) {
  const scheme = useColourScheme()
  const picture = (entry: AlgorithmRecord, size: number) => <SheetPicture record={entry} scheme={scheme} arrows={data.arrows.get(entry.id)} size={size} label="" />
  const row = (tie: 'mirror' | 'backwards' | 'both', own: string, other: string) => {
    const id = tie === 'both' ? ties?.mirror : ties?.[tie]
    const found = id ? byId.get(id) : undefined
    if (!found) return null
    if (found.id === record.id) return <p className={css({ display: { base: 'none', lg: 'block' }, fontSize: 'sm', lineHeight: '1.4', color: 'onBodyDim' })}>{own}</p>
    return (
      <button type="button" onClick={() => onPick(found.id)} className={relativeKey}>
        {picture(found, 48)}
        <span><strong className={css({ display: 'block' })} style={{ color: TIES[tie].colour }}>{TIES[tie].label}</strong><span className={css({ display: { base: 'none', lg: 'inline' } })}>{other}</span></span>
      </button>
    )
  }
  const start = (ties?.start ?? []).flatMap((id) => byId.get(id) ?? [])
  return (
    <div aria-live="polite" className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}>
      <div className={css({ display: 'flex', alignItems: 'center', gap: '4', flexDirection: { base: 'row', lg: 'column' } })}>
        <span className={css({ '& svg': { w: { base: '84px', lg: '132px' }, h: 'auto' } })}>{picture(record, 132)}</span>
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '1.5', alignItems: { lg: 'center' }, textAlign: { lg: 'center' }, minW: '0' })}>
          <strong className={css({ fontSize: 'xl', lineHeight: '1.1', fontWeight: 'heavy' })}>{caseTitle(record.name) || 'This case'}</strong>
          <AlgText alg={record.algorithm} />
        </div>
      </div>
      <div className={css({ display: 'flex', flexDirection: { base: 'row', lg: 'column' }, gap: { base: '1.5', lg: '3' }, _empty: { display: 'none' } })}>
        {ties?.mirror && ties.mirror === ties.backwards && ties.mirror !== record.id ? row('both', '', 'The same turns in a mirror, or last to first.') : (
          <>
            {row('mirror', 'It is its own mirror image.', 'The same turns, seen in a mirror.')}
            {row('backwards', 'The same turns backwards solve it too.', 'The same turns, last to first.')}
          </>
        )}
      </div>
      {start.length > 0 && (
        <div className={css({ display: { base: 'none', lg: 'flex' }, flexDirection: 'column', gap: '1.5' })}>
          <span className={css({ fontSize: 'sm', fontWeight: 'bold' })}>Starts the same as</span>
          <div className={css({ display: 'flex', flexWrap: 'wrap', gap: '1.5' })}>
            {start.slice(0, START_SHOWN).map((entry) => <button key={entry.id} type="button" aria-label={caseInWords(entry)} onClick={() => onPick(entry.id)} className={css({ p: '1', borderRadius: 'control', bg: 'key', cursor: 'pointer', _hover: { bg: '#3a3e46' }, _focusVisible: { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' } })}>{picture(entry, 48)}</button>)}
          </div>
        </div>
      )}
      <div className={css(noPrint, { display: 'grid', gridTemplateColumns: { base: 'repeat(2, minmax(0, 1fr))', lg: 'minmax(0, 1fr)' }, gap: '2', pt: { lg: '1' }, '& > :last-child': { gridColumn: '1 / -1' } })}>
        <a href={caseHref(record.id)} className={primaryButton}>Picture it</a>
        <button type="button" onClick={() => void drillCases([record])} className={secondaryButton}>Drill it</button>
        <button type="button" onClick={() => onPick(undefined)} className={css({ minH: '44px', color: 'onBody', fontSize: 'sm', fontWeight: 'semibold', textDecoration: 'underline', textUnderlineOffset: '3px', cursor: 'pointer', _focusVisible: { outline: '3px solid', outlineColor: 'onBody' } })}>Show the whole map</button>
      </div>
    </div>
  )
}
