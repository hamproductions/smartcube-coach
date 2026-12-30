import { css } from 'styled-system/css'
import { routeHref } from '../../../app/route'
import type { Slot } from '../../../domain/caseArt'
import type { AlgorithmGroup } from '../../../sheets/algorithmGroups'

export const groupAnchor = (sheet: string, group: string) => `sheet-${sheet}-${group}`

export function goToGroup(sheet: string, group: string) {
  const heading = document.getElementById(groupAnchor(sheet, group))
  heading?.closest('section')?.scrollIntoView({ block: 'start' })
  heading?.focus({ preventScroll: true })
}

const SLOTS: Array<[Slot, string]> = [['FR', 'Front right'], ['FL', 'Front left'], ['BL', 'Back left'], ['BR', 'Back right']]

export function SlotSwitch({ slot, onSlot }: { slot: Slot; onSlot: (slot: Slot) => void }) {
  return (
    <fieldset className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: '3', rowGap: '1.5', border: 'none', p: '0', m: '0', minW: '0', _print: { display: 'none' } })}>
      <legend className={css({ float: 'left', fontSize: 'sm', fontWeight: 'semibold', mb: '1.5' })}>Slot</legend>
      <div className={css({ display: 'grid', gridTemplateColumns: { base: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, auto)' }, gap: '1', p: '1', borderRadius: 'sticker', bg: 'body', w: { base: 'full', sm: 'auto' } })}>
        {SLOTS.map(([value, label]) => (
          <label key={value} className={css({
            display: 'grid', placeItems: 'center', minH: '44px', px: '4', borderRadius: 'control', bg: 'key', color: 'onBodyDim', fontSize: 'sm', fontWeight: 'semibold', cursor: 'pointer', _hover: { color: 'onBody' },
            '&:has(:checked)': { bg: 'face', color: 'onFace' }, '&:has(:focus-visible)': { outline: '3px solid', outlineColor: 'currentColor', outlineOffset: '-3px' }
          })}>
            <input type="radio" name="sheet-slot" value={value} checked={slot === value} onChange={() => onSlot(value)} className={css({ position: 'absolute', opacity: '0', w: '1px', h: '1px' })} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** The page is rebuilt when its address changes, so a jump only rewrites the address and moves the view. */
export function JumpLinks({ sheet, groups }: { sheet: string; groups: AlgorithmGroup[] }) {
  return (
    <nav aria-label="Groups on this sheet" className={css({ position: 'sticky', top: '0', zIndex: '5', py: '1.5', bg: 'surface', _print: { display: 'none' } })}>
      <ul className={css({ listStyle: 'none', display: 'flex', gap: '1.5', p: '1', m: '-4px', overflowX: 'auto', scrollbarWidth: 'none' })}>
        {groups.map((group) => {
          const href = routeHref({ section: 'sheets', detail: sheet, item: group.id })
          return (
            <li key={group.id} className={css({ flexShrink: '0' })}>
              <a href={href} onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey) return
                event.preventDefault()
                window.history.replaceState(null, '', href)
                goToGroup(sheet, group.id)
              }} className={css({ display: 'inline-flex', alignItems: 'center', minH: '44px', px: '3', borderRadius: 'control', bg: 'container', fontSize: 'sm', fontWeight: 'medium', textDecoration: 'none', _hover: { bg: 'floating' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '1px' } })}>{group.jump ?? group.title}</a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
