import { css } from 'styled-system/css'
import { CROSS_GROUPS, EDGE_FACELETS, edgeStickers } from '../../../sheets/skillCross'
import type { ColorScheme } from '../../ui/LastLayerDiagram'
import { Section } from '../../ui/Page'
import { SheetFrame } from '../SheetFrame'
import { EdgeMap } from './EdgeMap'
import { DrillButton, hint, sheetInfo, tileRaw, turns, useColourScheme } from './parts'

const SIDE_WORDS: Record<string, string> = { U: 'top', D: 'bottom', F: 'front', B: 'back', L: 'left', R: 'right' }
const WHOLE_CROSS = Object.fromEntries((['F', 'R', 'B', 'L'] as const).flatMap((side) => { const [down, out] = EDGE_FACELETS[`D${side}`]; return [[down, 'D'], [out, side]] })) as Record<number, keyof ColorScheme>

export function CrossSheet() {
  const scheme = useColourScheme()
  return (
    <SheetFrame sheet={sheetInfo('cross')} actions={<DrillButton trainer="cross-plan">Open the cross drill</DrillButton>}>
      <div className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6' })}>
        <div className={css({ w: '200px', flexShrink: '0' })}><EdgeMap stickers={WHOLE_CROSS} scheme={scheme} label={`The finished cross: ${scheme.F} in front, ${scheme.R} on the right, ${scheme.B} behind, ${scheme.L} on the left`} /></div>
        <div className={css({ display: 'grid', gap: '3', flex: '1 1 280px', maxW: '62ch' })}>
          <h2 className={css({ fontSize: { base: 'lg', md: 'xl' }, fontWeight: 'bold', lineHeight: '1.25', letterSpacing: '-0.01em' })}>With {scheme.F} in front: {scheme.R} on the right, {scheme.B} behind, {scheme.L} on the left.</h2>
          <p className={hint}>Each picture shows the cube from above with its sides folded out and the front at the bottom. The outer rim is the {scheme.D} side underneath. The edge shown is {scheme.D} and {scheme.F}, and the dashed outline is its home.</p>
          <p className={hint}>For another edge, hold its colour in front. The turns keep every cross edge that is already home.</p>
        </div>
      </div>
      {CROSS_GROUPS.map((group) => (
        <div key={group.id} className={css({ breakInside: 'avoid', _print: { mt: '4' } })}>
          <Section id={`cross-${group.id}`} title={group.title.replace('cross colour', scheme.D)}>
            <ul className={css({ listStyle: 'none', p: '0', m: '0', display: 'grid', gap: '3', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', md: { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }, _print: { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' } })}>
              {group.spots.map((entry) => (
                <li key={entry.spot} className={css(tileRaw, { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2.5' })}>
                  <EdgeMap stickers={edgeStickers(entry)} home={EDGE_FACELETS.DF} scheme={scheme} label={`Edge at the ${[...entry.spot].map((side) => SIDE_WORDS[side]).join(' ')}`} />
                  <span className={css({ display: 'grid', gap: '1' })}>
                    {entry.turns.map((run, index) => <span key={run} className={turns} style={{ fontSize: 20 }}>{index > 0 && <span className={css({ fontSize: 'sm', fontWeight: 'normal', color: 'inkVariant' })}>or </span>}{run}</span>)}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      ))}
    </SheetFrame>
  )
}
