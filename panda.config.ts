import { defineConfig } from '@pandacss/dev'

// Stickerless: the interface is built from the cube's own parts. Black plastic holds
// coloured stickers, and each of the six sections owns one face colour (`face`/`onFace`,
// set by `data-face` on the shell). See docs/design-system.md.
export default defineConfig({
  preflight: true,
  presets: ['@pandacss/preset-base'],

  include: ['./src/**/*.{js,jsx,ts,tsx}'],
  exclude: [],

  theme: {
    extend: {
      keyframes: {
        pacerPulse: {
          '0%': { transform: 'scale(0.94)', opacity: '1' },
          '100%': { transform: 'scale(1.08)', opacity: '0.35' }
        }
      },
      breakpoints: {
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
        '2xl': '1536px'
      },
      tokens: {
        fonts: {
          // Rubik was drawn for Chrome Cube Lab so that each letter sits in one cubelet.
          // Numbers use the same family with tabular figures.
          sans: { value: "'Rubik Variable', system-ui, sans-serif" },
          mono: { value: "'Rubik Variable', system-ui, sans-serif" }
        },
        fontWeights: {
          normal: { value: '400' },
          medium: { value: '500' },
          semibold: { value: '600' },
          bold: { value: '700' },
          heavy: { value: '800' },
          black: { value: '900' }
        },
        colors: {
          body: { value: '#101114' },
          key: { value: '#282b31' },
          onBody: { value: '#f5f6f8' },
          onBodyDim: { value: '#b4b9c2' },
          stop: { value: '#ff7a1f' },
          go: { value: '#12b65a' },
          cube: {
            u: { value: '#ffffff' },
            d: { value: '#ffd500' },
            f: { value: '#12b65a' },
            b: { value: '#0b5bd3' },
            r: { value: '#d1202a' },
            l: { value: '#ff7a1f' }
          }
        },
        radii: {
          sticker: { value: '13px' },
          control: { value: '10px' },
          card: { value: '18px' },
          pill: { value: '9999px' }
        },
        spacing: {
          // 4px base, per the design system. The numeric scale must exist or every
          // px/py/gap/h in the app silently resolves to nothing and the layout collapses.
          '0.5': { value: '2px' },
          '1': { value: '4px' },
          '1.5': { value: '6px' },
          '2': { value: '8px' },
          '2.5': { value: '10px' },
          '3': { value: '12px' },
          '3.5': { value: '14px' },
          '4': { value: '16px' },
          '5': { value: '20px' },
          '6': { value: '24px' },
          '7': { value: '28px' },
          '8': { value: '32px' },
          '9': { value: '36px' },
          '10': { value: '40px' },
          '11': { value: '44px' },
          '12': { value: '48px' },
          '14': { value: '56px' },
          '16': { value: '64px' },
          '20': { value: '80px' },
          gutter: { value: '16px' },
          // Interactive targets are pressed with a cube in both hands.
          touch: { value: '48px' }
        },
        sizes: {
          // Numeric entries mirror the spacing scale. Without them `h: '8'` passed the
          // raw number through as 8px instead of 32px, which silently collapsed a
          // progress bar, a picture box, a CTA and a set of transport controls before it
          // was traced. Any property reading this scale now behaves like spacing does.
          '0.5': { value: '2px' },
          '1': { value: '4px' },
          '1.5': { value: '6px' },
          '2': { value: '8px' },
          '2.5': { value: '10px' },
          '3': { value: '12px' },
          '3.5': { value: '14px' },
          '4': { value: '16px' },
          '5': { value: '20px' },
          '6': { value: '24px' },
          '7': { value: '28px' },
          '8': { value: '32px' },
          '9': { value: '36px' },
          '10': { value: '40px' },
          '11': { value: '44px' },
          '12': { value: '48px' },
          '14': { value: '56px' },
          '16': { value: '64px' },
          '20': { value: '80px' },
          '32': { value: '128px' },
          touch: { value: '48px' },
          // 'w: full' and friends silently do nothing without these, which collapsed
          // every full-width child to its content width.
          full: { value: '100%' },
          screen: { value: '100vw' },
          fit: { value: 'fit-content' },
          reading: { value: '68ch' }
        },
        fontSizes: {
          // Standard scale as well as the named design-system sizes: surfaces written
          // before the export use these, and without them every small label falls back
          // to body size and overflows its row.
          '2xs': { value: '11px' },
          xs: { value: '13px' },
          sm: { value: '15px' },
          md: { value: '17px' },
          lg: { value: '20px' },
          xl: { value: '24px' },
          '2xl': { value: '32px' },
          '3xl': { value: '40px' },
          '4xl': { value: '36px' },
          '6xl': { value: '60px' },
          '8xl': { value: '96px' },
          timer: { value: '120px' },
          timerMobile: { value: '72px' },
          scramble: { value: '24px' },
          headline: { value: '32px' },
          body: { value: '16px' },
          data: { value: '14px' },
          label: { value: '12px' }
        }
      },
      semanticTokens: {
        colors: {
          surface: { value: { base: '#e6e8ec', _light: '#e6e8ec', _dark: '#1d1f24' } },
          container: { value: { base: '#ffffff', _light: '#ffffff', _dark: '#2a2d33' } },
          floating: { value: { base: '#d3d7de', _light: '#d3d7de', _dark: '#40444d' } },
          ink: { value: { base: '#101114', _light: '#101114', _dark: '#f5f6f8' } },
          inkVariant: { value: { base: '#4a4f59', _light: '#4a4f59', _dark: '#bcc1ca' } },
          outline: { value: { base: '#5d636f', _light: '#5d636f', _dark: '#9aa0ab' } },
          good: { value: { base: '#08702f', _light: '#08702f', _dark: '#4fe08c' } },
          amber: { value: { base: '#9a4a00', _light: '#9a4a00', _dark: '#ffb054' } },
          error: { value: { base: '#b8141f', _light: '#b8141f', _dark: '#ff9289' } },
          look: { value: { base: '#d95700', _light: '#d95700', _dark: '#ff9a55' } },
          turn: { value: { base: '#0b5bd3', _light: '#0b5bd3', _dark: '#7db0ff' } },
          lineCross: { value: { base: '#666c78', _light: '#666c78', _dark: '#ffffff' } },
          lineF2l: { value: { base: '#0c8a45', _light: '#0c8a45', _dark: '#2fd277' } },
          lineOll: { value: { base: '#a87b00', _light: '#a87b00', _dark: '#ffd500' } },
          linePll: { value: { base: '#0b5bd3', _light: '#0b5bd3', _dark: '#7db0ff' } },
          scrim: { value: { base: 'rgba(16,17,20,0.6)', _light: 'rgba(16,17,20,0.6)', _dark: 'rgba(8,9,11,0.76)' } },
          face: { value: 'var(--face)' },
          onFace: { value: 'var(--on-face)' }
        }
      }
    }
  },

  jsxFramework: 'react',
  outdir: './styled-system',

  importMap: {
    css: 'styled-system/css',
    recipes: 'styled-system/recipes',
    patterns: 'styled-system/patterns',
    jsx: 'styled-system/jsx'
  },

  globalCss: {
    html: { colorScheme: { base: 'light', _dark: 'dark' } },
    ':root': { '--face': '#ffd500', '--on-face': '#101114' },
    'html, body': {
      bg: 'surface',
      color: 'ink',
      fontFamily: 'sans',
      WebkitFontSmoothing: 'antialiased'
    },
    body: { margin: '0', minWidth: '320px' },
    'button, a': { font: 'inherit', color: 'inherit' },
    ':where(a[href], button, summary, select, label[for], input[type=checkbox], input[type=radio], input[type=range], [role=button], [role=tab], [role=switch])': { cursor: 'pointer' },
    ':where(button, select, input, textarea):disabled': { cursor: 'not-allowed' },
    // The finger sees that it landed before anything else is drawn.
    ':is(a[href], button, summary, [role=button], [role=tab]):active:not(:disabled)': { opacity: '0.55' },
    ':where(button, a, input, select, textarea, summary):focus-visible': { outline: '3px solid {colors.ink}', outlineOffset: '2px' }
  },

  lightningcss: true,
  minify: process.env.NODE_ENV === 'production',
  hash: process.env.NODE_ENV === 'production' ? { className: true, cssVar: true } : false
})
