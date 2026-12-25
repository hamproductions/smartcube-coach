import { css } from 'styled-system/css'

export const work = css({ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: { base: '3', lg: '5' }, w: 'full', maxW: '56rem', minH: { base: '10rem', lg: '14rem' } })

export const command = css({ fontSize: { base: '34px', md: 'clamp(44px, 5.2vw, 76px)' }, lineHeight: '1', fontWeight: 'heavy', letterSpacing: '-0.035em', textAlign: 'center', textWrap: 'balance', maxW: '15ch' })
