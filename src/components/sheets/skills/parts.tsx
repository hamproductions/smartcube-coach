import type { ReactNode } from 'react'
import { css } from 'styled-system/css'
import type { PlanPreset } from '../../../coaching/plan'
import { SHEETS, type SheetInfo } from '../../../sheets/sheets'
import { launchDrill } from '../../train/launch'
import { primaryButton } from '../../ui/Page'
export { useColourScheme } from '../../ui/useColourScheme'

export const GROUND = '#101114'
export const LIT = '#ffffff'

export const sheetInfo = (id: string) => SHEETS.find((sheet) => sheet.id === id) as SheetInfo

export const focusRing = css.raw({ _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' } })
export const hint = css({ fontSize: 'sm', lineHeight: '1.45', color: 'inkVariant', maxW: '62ch' })
export const turns = css({ fontWeight: 'semibold', fontVariantNumeric: 'tabular-nums', wordSpacing: '0.12em', lineHeight: '1.25' })
export const tileRaw = css.raw({ bg: 'container', borderRadius: 'card', p: '3', minW: '0', breakInside: 'avoid' })
export const screenOnly = css.raw({ _print: { display: 'none' } })

export function DrillButton({ trainer, preset, children }: { trainer: string; preset?: PlanPreset; children: string }) {
  return <button type="button" aria-label={children} className={primaryButton} onClick={() => void launchDrill(trainer, preset)}>Drill</button>
}

export function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: Array<{ id: T; title: string }>; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className={css({ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '4px', p: '4px', borderRadius: 'sticker', bg: 'body' })}>
      {options.map(({ id, title }) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={css({ minH: '44px', px: '2', borderRadius: '9px', fontSize: 'sm', fontWeight: 'semibold', cursor: 'pointer', color: 'onBodyDim', bg: 'key', _hover: { color: 'onBody' }, _focusVisible: { outline: '3px solid', outlineColor: 'currentColor', outlineOffset: '-3px' } }, value === id && { bg: 'face', color: 'onFace', _hover: { color: 'onFace' } })}
        >
          {title}
        </button>
      ))}
    </div>
  )
}
