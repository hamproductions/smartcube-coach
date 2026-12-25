import { css } from 'styled-system/css'

const ring = { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' } as const

export const ringed = css.raw({ _focusVisible: ring })

/** A card that opens something: the whole of it is the link. */
export const linkCardRaw = css.raw({
  display: 'flex', minW: '0', bg: 'container', color: 'ink', borderRadius: 'card', borderWidth: '2px', borderColor: 'transparent',
  textDecoration: 'none', transition: 'border-color 120ms', _hover: { borderColor: 'ink' }, _focusVisible: ring
})

export const textLinkRaw = css.raw({
  display: 'inline-flex', alignItems: 'center', minH: '44px', color: 'ink', fontWeight: 'semibold',
  textDecoration: 'underline', textUnderlineOffset: '3px', textDecorationThickness: '2px', textDecorationColor: 'outline',
  _hover: { textDecorationColor: 'ink' }, _focusVisible: { ...ring, borderRadius: '4px' }
})
export const textLink = css(textLinkRaw)

export const bandLink = css({
  display: 'inline-flex', alignItems: 'center', alignSelf: 'flex-start', minH: '44px', fontSize: 'sm', fontWeight: 'semibold',
  textDecoration: 'underline', textUnderlineOffset: '3px', _print: { display: 'none' },
  _focusVisible: { outline: '3px solid', outlineColor: 'onFace', outlineOffset: '2px' }
})

export const plainList = css.raw({ listStyle: 'none', m: '0', p: '0' })
export const quiet = css({ fontSize: 'sm', color: 'inkVariant', lineHeight: '1.5', maxW: '66ch' })
export const noPrint = css.raw({ _print: { display: 'none' } })
