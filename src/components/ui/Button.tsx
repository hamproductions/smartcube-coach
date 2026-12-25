import { styled } from 'styled-system/jsx'

export const Button = styled('button', {
  base: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '2',
    px: '5', minH: 'touch', borderRadius: 'control', borderWidth: '2px',
    fontSize: 'sm', lineHeight: '1.2', fontWeight: 'semibold', cursor: 'pointer',
    transition: 'background 120ms, border-color 120ms, transform 90ms',
    _active: { transform: 'scale(0.97)' },
    _focusVisible: { outline: '3px solid', outlineColor: 'ink', outlineOffset: '2px' },
    _disabled: { opacity: '0.45', cursor: 'not-allowed', _active: { transform: 'none' } }
  },
  variants: {
    variant: {
      solid: { bg: 'face', borderWidth: '4px', borderRadius: 'sticker', borderColor: 'body', color: 'onFace', fontWeight: 'bold', _hover: { filter: 'brightness(1.07)' } },
      outline: { bg: 'container', borderColor: 'outline', color: 'ink', _hover: { borderColor: 'ink' } },
      ghost: { bg: 'transparent', borderColor: 'transparent', color: 'inkVariant', _hover: { color: 'ink', bg: 'floating' } }
    },
    size: {
      sm: { minH: '44px', px: '4' },
      xs: { minH: '44px', px: '3', fontSize: 'xs' }
    }
  },
  defaultVariants: { variant: 'outline' }
})
