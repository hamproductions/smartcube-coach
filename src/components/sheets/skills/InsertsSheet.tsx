import { useEffect, useMemo, useState } from 'react'
import { css } from 'styled-system/css'
import type { KPuzzle } from 'cubing/kpuzzle'
import type { Slot } from '../../../domain/caseArt'
import { INSERTS, INSERT_SLOTS, SPOT_NAMES, TOP_SPOTS, insertEffect, verdict, type Insert, type InsertEffect } from '../../../sheets/skillInserts'
import { SLOT_LABEL } from '../../train/f2l/queue'
import { sectionTitle, secondaryButton } from '../../ui/Page'
import { SheetFrame } from '../SheetFrame'
import { InsertMap } from './InsertMap'
import { Choice, DrillButton, focusRing, hint, screenOnly, sheetInfo, tileRaw, turns } from './parts'

type Row = Insert & { effect: InsertEffect }

const isCorner = (spot: string) => spot.length === 3
/** At most one corner and one edge, as a pair has. */
const picking = (picked: string[], spot: string) => (picked.includes(spot) ? picked.filter((entry) => entry !== spot) : [...picked.filter((entry) => isCorner(entry) !== isCorner(spot)), spot])
const names = (spots: string[]) => spots.map((spot) => SPOT_NAMES[spot].toLowerCase()).join(' and ')

function outcome({ fates }: InsertEffect, picked: string[]) {
  const said = verdict({ fates, slotsKept: [] }, picked)
  if (said === 'stays') return 'Stays put'
  if (said === 'turns') return `Moves to the ${names(picked.map((spot) => fates[spot].to))}`
  if (said === 'goes-in') return 'Goes into the slot'
  return picked.length > 1 ? 'Splits up' : `Lands in the ${names([fates[picked[0]].to])}, turned over`
}

const kept = (row: Row, picked: string[]) => ['stays', 'turns'].includes(verdict(row.effect, picked))

function InsertCard({ row, picked }: { row: Row; picked: string[] }) {
  return (
    <li className={css(tileRaw, { display: 'flex', flexDirection: 'column', gap: '2' })}>
      <InsertMap effect={row.effect} picked={picked} />
      <span className={turns} style={{ fontSize: 20 }}>{row.moves}</span>
      {row.name && <span className={css({ fontSize: 'sm', color: 'inkVariant' })}>{row.name}</span>}
      {picked.length > 0 && <span className={css({ fontSize: 'sm', lineHeight: '1.35', fontWeight: 'semibold', color: kept(row, picked) ? 'good' : 'inkVariant' })}>{outcome(row.effect, picked)}</span>}
    </li>
  )
}

const grid = css({ listStyle: 'none', p: '0', m: '0', display: 'grid', gap: '3', gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))', md: { gridTemplateColumns: 'repeat(auto-fill, minmax(168px, 1fr))' } })
const groupTitle = css({ fontSize: 'lg', fontWeight: 'bold', lineHeight: '1.2', mb: '3' })

function InsertGroups({ rows, picked }: { rows: Row[]; picked: string[] }) {
  if (!picked.length) return <ul className={grid}>{rows.map((row) => <InsertCard key={row.moves} row={row} picked={picked} />)}</ul>
  const what = picked.length > 1 ? 'pair' : 'piece'
  const groups = [
    { title: `Keeps the ${what}`, rows: rows.filter((row) => kept(row, picked)), none: `Every insert here breaks up the pair. Turn the top first, or insert the ${what} now.` },
    { title: `Moves the ${what} out of place`, rows: rows.filter((row) => !kept(row, picked)), none: '' }
  ].filter((group) => group.rows.length || group.none)
  return (
    <div className={css({ display: 'grid', gap: '6' })}>
      {groups.map((group) => (
        <div key={group.title}>
          <h3 className={groupTitle}>{group.title}</h3>
          {group.rows.length ? <ul className={grid}>{group.rows.map((row) => <InsertCard key={row.moves} row={row} picked={picked} />)}</ul> : <p className={hint}>{group.none}</p>}
        </div>
      ))}
    </div>
  )
}

function SpotPicker({ picked, onPick }: { picked: string[]; onPick: (spot: string) => void }) {
  return (
    <div role="group" aria-label="Top layer, front at the bottom" className={css({ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '5px', p: '8px', w: 'full', maxW: '240px', aspectRatio: '1', bg: 'body', borderRadius: 'card' })}>
      {TOP_SPOTS.map((spot) => spot ? (
        <button
          key={spot}
          type="button"
          aria-pressed={picked.includes(spot)}
          aria-label={SPOT_NAMES[spot]}
          onClick={() => onPick(spot)}
          className={css({ minH: '44px', borderRadius: 'control', cursor: 'pointer', bg: 'onBodyDim', display: 'grid', placeItems: 'center', borderWidth: '3px', borderColor: 'transparent', _hover: { borderColor: 'cube.d' } }, focusRing, { _focusVisible: { outlineColor: 'onBody' } }, picked.includes(spot) && { bg: 'cube.d' })}
        >
          {picked.includes(spot) && <span aria-hidden className={css({ w: '16px', h: '16px', borderRadius: '50%', bg: 'body' })} />}
        </button>
      ) : <span key="centre" className={css({ borderRadius: 'control', bg: 'key' })} />)}
    </div>
  )
}

function Key() {
  const swatch = css({ display: 'inline-block', w: '18px', h: '18px', borderRadius: '5px', flexShrink: '0', borderWidth: '2px', borderColor: 'body' })
  const item = css({ display: 'flex', alignItems: 'center', gap: '2' })
  return (
    <ul aria-label="Colours" className={css({ listStyle: 'none', p: '0', m: '0', display: 'flex', flexWrap: 'wrap', columnGap: '5', rowGap: '2', fontSize: 'sm' })}>
      <li className={item}><span aria-hidden className={swatch} style={{ background: '#12b65a' }} />Safe. An arrow means it moves with the top</li>
      <li className={item}><span aria-hidden className={swatch} style={{ background: '#ffffff' }} />Goes into the slot</li>
      <li className={item}><span aria-hidden className={swatch} style={{ background: '#40444d' }} />Knocked away</li>
    </ul>
  )
}

export function InsertsSheet() {
  const [slot, setSlot] = useState<Slot>('FR')
  const [picked, setPicked] = useState<string[]>([])
  const [puzzle, setPuzzle] = useState<KPuzzle>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let cancelled = false
    void import('cubing/puzzles').then(({ cube3x3x3 }) => cube3x3x3.kpuzzle()).then((loaded) => { if (!cancelled) setPuzzle(loaded) }).catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true }
  }, [])
  const rows = useMemo(() => puzzle && Object.fromEntries(INSERT_SLOTS.map((entry) => [entry, INSERTS[entry].map((insert): Row => ({ ...insert, effect: insertEffect(puzzle, insert.moves) }))])), [puzzle])
  const said = picked.length && rows ? `${rows[slot].filter((row) => kept(row, picked)).length} of ${rows[slot].length} inserts keep it` : ''

  return (
    <SheetFrame sheet={sheetInfo('inserts')} actions={<DrillButton trainer="free-pair">Open the free pair sheet</DrillButton>}>
      <div className={css({ display: 'grid', gap: '8', gridTemplateColumns: 'minmax(0, 1fr)', lg: { gridTemplateColumns: '260px minmax(0, 1fr)' }, alignItems: 'start', _print: { display: 'block' } })}>
        <div className={css({ display: 'grid', gap: '6', gridTemplateColumns: 'minmax(0, 1fr)', sm: { gridTemplateColumns: 'repeat(2, minmax(0, 260px))' }, lg: { gridTemplateColumns: 'minmax(0, 1fr)', position: 'sticky', top: '6' } }, screenOnly)}>
          <div className={css({ display: 'grid', gap: '2.5', alignContent: 'start' })}>
            <h2 className={css({ fontSize: 'lg', fontWeight: 'bold', lineHeight: '1.2' })}>Slot you are filling</h2>
            <Choice label="Slot you are filling" options={INSERT_SLOTS.map((id) => ({ id, title: SLOT_LABEL[id] }))} value={slot} onChange={setSlot} />
          </div>
          <div className={css({ display: 'grid', gap: '2.5', alignContent: 'start' })}>
            <h2 className={css({ fontSize: 'lg', fontWeight: 'bold', lineHeight: '1.2' })}>Where is your next pair?</h2>
            <p className={hint}>Tap its corner and its edge, or one free piece.</p>
            <SpotPicker picked={picked} onPick={(spot) => setPicked((current) => picking(current, spot))} />
            <p aria-live="polite" className={css({ fontSize: 'sm', fontWeight: 'semibold', minH: '1.45em' })}>{said}</p>
            {picked.length > 0 && <button type="button" className={secondaryButton} onClick={() => setPicked([])}>Clear</button>}
          </div>
        </div>
        <div className={css({ display: 'grid', gap: '5', minW: '0', _print: { display: 'block' } })}>
          <p className={hint}>The top layer from above, front at the bottom. The small squares are the four slots, and no insert here disturbs the other three.</p>
          <Key />
          {failed && <p role="alert">The maps did not load. Reload the page.</p>}
          {rows && INSERT_SLOTS.map((entry) => (
            <section key={entry} aria-label={`${SLOT_LABEL[entry]} inserts`} className={css(entry !== slot && { display: 'none' }, { _print: { display: 'block', mt: '6' } })}>
              <h2 className={sectionTitle} style={{ marginBottom: 12 }}>{SLOT_LABEL[entry]}</h2>
              <InsertGroups rows={rows[entry]} picked={picked} />
            </section>
          ))}
        </div>
      </div>
    </SheetFrame>
  )
}
