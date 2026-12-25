import { useEffect, useMemo, useRef, useState } from 'react'
import { css } from 'styled-system/css'
import { PLL_VIEWS, topTurnsFor, withoutTopTurn, type Look } from '../../../sheets/skillPll'
import { primaryButton, sectionTitle } from '../../ui/Page'
import { SheetFrame } from '../SheetFrame'
import { useAlgorithmSheet } from '../algorithms/useAlgorithmSheet'
import { BothFaces, FamilyPicker, Legend, PllBoard, type Side, type Solution } from './PllBoard'
import { DrillButton, sheetInfo, useColourScheme } from './parts'

const TITLES: Record<Side, string> = { see: 'Side one: what you see', turn: 'Side two: what you turn' }
const ALL_PLL = Object.keys(PLL_VIEWS)

/** Paper size cannot be set on an element, only on the page. Each side also fits on one Letter page. */
const PAPER = '@page { size: A4 portrait; margin: 8mm }'

/** The algorithm the solver really turns when their solves show one, else the one in the app. */
function useSolutions() {
  const { records, entryFor } = useAlgorithmSheet('pll', 'FR')
  const [solutions, setSolutions] = useState<Map<string, Solution>>(new Map())
  const entries = records.map(entryFor)
  const wanted = entries.map(({ record, own, book }) => ({ id: record.id, turns: withoutTopTurn(own ?? book) }))
  const key = JSON.stringify(wanted)
  useEffect(() => {
    let cancelled = false
    void Promise.all((JSON.parse(key) as typeof wanted).map(async ({ id, turns }): Promise<[string, Solution]> => [id, { turns, topTurns: await topTurnsFor(turns) }]))
      .then((found) => { if (!cancelled) setSolutions(new Map(found)) })
      .catch(() => undefined)
    return () => { cancelled = true }
  }, [key])
  return { solutions, own: entries.some((entry) => entry.own) }
}

export function PllTwoSidesSheet() {
  const scheme = useColourScheme()
  const { solutions, own } = useSolutions()
  const [side, setSide] = useState<Side>('see')
  const [only, setOnly] = useState<Look>()
  const board = useRef<HTMLDivElement>(null)

  const turnOver = () => {
    setSide((current) => (current === 'see' ? 'turn' : 'see'))
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) board.current?.animate?.([{ transform: 'perspective(1800px) rotateY(-80deg)' }, { transform: 'perspective(1800px) rotateY(0deg)' }], { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
  }

  const shown = useMemo(() => <PllBoard side={side} scheme={scheme} solutions={solutions} only={only} />, [side, scheme, solutions, only])
  const paper = useMemo(() => (['see', 'turn'] as const).map((face) => (
    <section key={face} aria-hidden className={css({ display: 'none', _print: { display: 'block', w: '194mm', breakInside: 'avoid' } }, face === 'see' && { _print: { breakAfter: 'page' } })}>
      <div className={css({ h: '12.5mm', color: 'body' })}>
        <p className={css({ fontSize: '15pt', fontWeight: 'heavy', letterSpacing: '-0.02em', lineHeight: '1.15' })}>PLL from two sides. {TITLES[face]}</p>
        <Legend side={face} own={own} />
      </div>
      <PllBoard paper side={face} scheme={scheme} solutions={solutions} />
    </section>
  )), [scheme, solutions, own])

  return (
    <div className={css({ _print: { '& [data-band]': { display: 'none' } } })}>
      <style>{PAPER}</style>
      <SheetFrame wide sheet={sheetInfo('pll-two-sides')} actions={<DrillButton trainer="cases" preset={{ kind: 'cases', set: 'PLL', mode: 'Recognize', ids: ALL_PLL }}>Practise naming them</DrillButton>}>
        <div className={css({ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '4', _print: { display: 'none' } })}>
          <div className={css({ position: 'sticky', top: '0', zIndex: '1', py: '2', bg: 'surface', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '3' })}>
            <p aria-live="polite" className={sectionTitle}>{TITLES[side]}</p>
            <button type="button" className={primaryButton} onClick={turnOver}>Turn over</button>
          </div>
          <BothFaces side={side} see={<Legend side="see" own={own} />} turn={<Legend side="turn" own={own} />} />
          <FamilyPicker only={only} onPick={setOnly} scheme={scheme} />
          <div ref={board}>{shown}</div>
        </div>
        {paper}
      </SheetFrame>
    </div>
  )
}
