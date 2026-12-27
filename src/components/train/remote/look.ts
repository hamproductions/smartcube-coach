import { css } from 'styled-system/css'

const ring = { outline: '3px solid', outlineColor: 'onBody', outlineOffset: '-3px' } as const

const plainRaw = css.raw({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '2', minH: '44px', minW: '44px', px: '3.5', borderRadius: 'control', bg: 'key', color: 'onBody', fontSize: 'sm', fontWeight: 'semibold', textDecoration: 'none', whiteSpace: 'nowrap', cursor: 'pointer',
  _hover: { bg: '#3a3e46' }, _pressed: { bg: 'onBody', color: 'body' }, _focusVisible: { ...ring, outlineOffset: '2px' }
})
export const plain = css(plainRaw)
/** The one thing to do next. */
export const main = css(plainRaw, { bg: 'face', color: 'onFace', minH: '48px', px: '6', fontWeight: 'bold', _hover: { bg: 'face', filter: 'brightness(1.07)' } })
export const connect = css(plainRaw, { bg: 'cube.u', color: 'body', fontWeight: 'bold', _hover: { bg: '#e6e8ec' } })
export const quiet = css(plainRaw, { bg: 'transparent', color: 'onBodyDim' })

export const pill = css({
  flexShrink: '0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '2', minH: '44px', px: '4', borderRadius: 'control', bg: 'key', color: 'onBody', fontSize: 'sm', fontWeight: 'medium', whiteSpace: 'nowrap', cursor: 'pointer',
  _pressed: { bg: 'face', color: 'onFace', fontWeight: 'bold' }, _focusVisible: ring
})
