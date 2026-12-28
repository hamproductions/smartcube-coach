import type { ReactNode } from 'react'
import { css, cx } from 'styled-system/css'
import { Icon, IC } from './Icon'

const GUTTER = { base: '16px', md: '40px' }
const column = (gutter: string) => `minmax(${gutter}, 1fr) minmax(0, 1160px) minmax(${gutter}, 1fr)`

export const pageFrameRaw = css.raw({
  w: 'full', display: 'grid', gridTemplateColumns: { base: column(GUTTER.base), md: column(GUTTER.md) }, alignContent: 'start',
  gap: '0', rowGap: { base: '6', md: '10' }, pb: { base: '10', md: '16' },
  '& > *': { gridColumn: '2', minW: '0' }, '& > :first-child': { mt: { base: '3', md: '6' } }
})
export const pageFrame = css(pageFrameRaw)

export const pageTitle = css({ fontSize: { base: '26px', md: '34px' }, lineHeight: '1.05', fontWeight: 'heavy', letterSpacing: '-0.03em', textWrap: 'balance' })

const backKey = css({ display: 'grid', placeItems: 'center', w: '11', h: '11', ml: '-3', flexShrink: '0', borderRadius: 'control', color: 'ink', _hover: { bg: 'floating' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' }, _print: { display: 'none' } })

export function BackKey({ href, label }: { href: string; label: string }) {
  return <a href={href} aria-label={label} className={backKey}><Icon d={IC.back} size={22} strokeWidth={2.4} /></a>
}

/** A page that is not Solve or Train says its name once, small, and where it came from. What it is for shows itself. */
export function PageHeader({ title, line, back, children }: { title: string; line?: string; back?: { href: string; label: string }; children?: ReactNode }) {
  return (
    <header className={css({ display: 'flex', flexDirection: 'column', gap: '2' })}>
      <div className={css({ display: 'flex', alignItems: 'center', gap: '1', minH: '11' })}>
        {back && <BackKey {...back} />}
        <h1 className={cx(pageTitle, css({ minW: '0', overflowWrap: 'anywhere' }))}>{title}</h1>
        {children && <div className={css({ ml: 'auto', display: 'flex', gap: '2', _print: { display: 'none' } })}>{children}</div>}
      </div>
      {line && <p className={css({ fontSize: 'md', lineHeight: '1.45', color: 'inkVariant', maxW: '62ch' })}>{line}</p>}
    </header>
  )
}

/** One screen with one thing on it, like Solve. `foot` is the line that holds the rest. */
export function OneThing({ label, foot, children }: { label: string; foot?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={label} className={css({ flex: '1', display: 'flex', flexDirection: 'column', alignItems: 'center', px: { base: '4', md: '8' }, pt: { base: '6', md: '10' }, pb: '1' })}>
      <div className={css({ flex: '1', w: 'full', maxW: '40rem', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' })}>{children}</div>
      {foot && <div className={css({ minH: '44px', mt: '4', display: 'flex', alignItems: 'center', justifyContent: 'center' })}>{foot}</div>}
    </section>
  )
}

/** Dim text that opens what the page keeps back. */
export const footKey = css({ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '2', minW: '44px', minH: '44px', px: '3', borderRadius: 'control', color: 'inkVariant', fontSize: 'sm', fontWeight: 'medium', fontVariantNumeric: 'tabular-nums', cursor: 'pointer', _hover: { color: 'ink' }, _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '-3px' } })
export const Up = () => <Icon d="M6 15l6-6 6 6" size={16} strokeWidth={2.4} />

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

export const primaryButton = css(primaryRaw)
export const secondaryButton = css(secondaryRaw)
export const dangerButton = css(dangerRaw)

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
