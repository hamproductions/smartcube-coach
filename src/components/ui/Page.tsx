import type { ReactNode } from 'react'
import { css, cx } from 'styled-system/css'

const GUTTER = { base: '16px', md: '40px' }
const column = (gutter: string) => `minmax(${gutter}, 1fr) minmax(0, 1160px) minmax(${gutter}, 1fr)`

export const pageFrameRaw = css.raw({
  w: 'full', display: 'grid', gridTemplateColumns: { base: column(GUTTER.base), md: column(GUTTER.md) }, alignContent: 'start',
  gap: '0', rowGap: { base: '10', md: '14' }, pb: { base: '10', md: '16' },
  '& > *': { gridColumn: '2', minW: '0' }, '& > [data-band]': { gridColumn: '1 / -1' }, '& > :first-child:not([data-band])': { mt: { base: '8', md: '10' } }
})
export const pageFrame = css(pageFrameRaw)

export function Band({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div data-band="" className={cx(css({ bg: 'face', color: 'onFace', display: 'grid', gridTemplateColumns: { base: column(GUTTER.base), md: column(GUTTER.md) }, '& > *': { gridColumn: '2', minW: '0' } }), className)}>{children}</div>
  )
}

export const bandTitle = css({ fontSize: { base: '34px', md: '52px' }, lineHeight: '1.02', fontWeight: 'heavy', letterSpacing: '-0.03em', textWrap: 'balance' })

export function PageHeader({ title, description, back, children }: { title: string; description: string; back?: ReactNode; children?: ReactNode }) {
  return (
    <Band>
      <header className={css({ display: 'flex', flexDirection: 'column', gap: '2', pt: { base: '5', md: '9' }, pb: { base: '6', md: '9' } })}>
        {back}
        <h1 className={bandTitle}>{title}</h1>
        <p className={css({ fontSize: { base: 'sm', md: 'md' }, lineHeight: '1.45', maxW: '62ch' })}>{description}</p>
        {children}
      </header>
    </Band>
  )
}

export function Section({ title, description, action, children, id }: { title: string; description?: ReactNode; action?: ReactNode; children: ReactNode; id?: string }) {
  const headingId = id ? `${id}-heading` : undefined
  return (
    <section id={id} aria-labelledby={headingId} className={css({ display: 'flex', flexDirection: 'column', gap: '4', minW: '0' })}>
      <div className={css({ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '3', flexWrap: 'wrap' })}>
        <div className={css({ display: 'flex', flexDirection: 'column', gap: '1', minW: '0' })}>
          <h2 id={headingId} className={sectionTitle}>{title}</h2>
          {description && <p className={css({ color: 'inkVariant', fontSize: 'sm', maxW: '70ch' })}>{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

export const sectionTitle = css({ fontSize: { base: 'lg', md: 'xl' }, lineHeight: '1.15', fontWeight: 'bold', letterSpacing: '-0.02em', color: 'ink' })

export const card = css({ bg: 'container', borderWidth: '1px', borderColor: 'transparent', borderRadius: 'card' })

const buttonBase = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '2',
  minH: '48px', px: '5', borderRadius: 'control', borderWidth: '2px',
  fontSize: 'sm', lineHeight: '1.2', fontWeight: 'semibold', textAlign: 'center', cursor: 'pointer', textDecoration: 'none',
  transition: 'background 120ms, border-color 120ms, transform 90ms',
  _active: { transform: 'scale(0.97)' },
  _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' },
  _disabled: { opacity: '0.45', cursor: 'not-allowed', _active: { transform: 'none' } }
} as const

/** A sticker on black plastic. One per screen: the action that starts something. */
export const primaryRaw = css.raw(buttonBase, { borderWidth: '4px', borderRadius: 'sticker', bg: 'face', borderColor: 'body', color: 'onFace', fontWeight: 'bold', _hover: { filter: 'brightness(1.07)' }, _disabled: { _hover: { filter: 'none' } } })
export const secondaryRaw = css.raw(buttonBase, { bg: 'container', borderColor: 'outline', color: 'ink', _hover: { borderColor: 'ink' }, _disabled: { _hover: { borderColor: 'outline' } } })
export const dangerRaw = css.raw(buttonBase, { bg: 'transparent', borderColor: 'error', color: 'error', _hover: { bg: 'floating' } })
/** On a flooded face: solid plastic for the main action, an outline for the other one. */
export const bandPrimaryRaw = css.raw(buttonBase, { borderRadius: 'sticker', bg: 'body', borderColor: 'body', color: 'onBody', fontWeight: 'bold', _hover: { bg: 'key', borderColor: 'key' }, _focusVisible: { outlineColor: 'onFace' } })
export const bandSecondaryRaw = css.raw(buttonBase, { bg: 'transparent', borderColor: 'onFace', color: 'onFace', _hover: { bg: 'rgba(16,17,20,0.1)' }, _focusVisible: { outlineColor: 'onFace' } })

export const primaryButton = css(primaryRaw)
export const secondaryButton = css(secondaryRaw)
export const dangerButton = css(dangerRaw)
export const bandPrimary = css(bandPrimaryRaw)
export const bandSecondary = css(bandSecondaryRaw)

export const textInputRaw = css.raw({
  w: 'full', minH: '48px', px: '3', py: '2', borderRadius: 'control',
  bg: 'container', color: 'ink', borderWidth: '2px', borderColor: 'outline', fontSize: 'sm',
  _placeholder: { color: 'outline' },
  _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '1px', borderColor: 'ink' }
})
export const textInput = css(textInputRaw)

export const fieldLabel = css({ display: 'flex', flexDirection: 'column', gap: '1.5', fontSize: 'sm', color: 'inkVariant', minW: '0' })

export const mono = css({ fontFamily: 'mono', fontVariantNumeric: 'tabular-nums' })

export const DASH = '–'

export const plain = (text: string) => text.replace(/\s*—\s*/g, ', ')
