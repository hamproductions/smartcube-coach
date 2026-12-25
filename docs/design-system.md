# Design system: Stickerless

Binding rules for this app's interface. Tokens live in `panda.config.ts`, the six page colours in `src/app/look.ts`. The interface is made of the cube's own parts: black plastic that holds coloured stickers. It replaced the near-black look with one green accent on 2026-12-25.

## Rules

1. **Six pages, six faces.** Coach yellow, Solve green, Train orange, Stats blue, Study red, Settings white. The page colour (`face`, text on it `onFace`) fills the page band, the active key in the rail, the active choice in a group, the next turn to make and the one main button.
2. **Colour is read from the corner of an eye.** The solver looks at the cube, not the screen, so state fills an area: yellow (`cube.d`) is "your turn", green (`go`) is right or clean, orange (`stop`) is wrong or stopped, plain is setting up. It is always said in words too.
3. **Black plastic groups things that belong together.** A `tray` (`body` ground, 4 to 6px gaps) holds stickers: the rail, segmented choices, the session tiles, the week, progress marks. No outlines around everything, no drop shadows, no hard offset shadows.
4. **Read from arm's length.** Instructions and verdicts use `big` or `spoken`, the clock uses `clock`, turns are 26px or more. Body text is 15px or more.
5. **One typeface: Rubik**, drawn for Chrome Cube Lab so each letter sits in one cubelet. Weights 400 to 800. Numbers use the same face with tabular figures; turns line up by spacing, not by a monospace font.
6. **Hands stay on the cube.** With a cube connected, anything done during practice has a turn that does it. See "The cube as a remote" in `docs/redesign/trainer-flows.md`. A button that a turn also fires says so (`Cue`).
7. **Every colour, radius and space comes from a token.** Panda `css()` only. Text on a flood uses the light tokens: put `light` on the flooded element, and `onFlood` on green or orange.
8. **Never call a screen done without looking at it** at 1440x900, 1280x680, 820x1180 and 390x844, in light and dark.

## Tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `surface` | `#e6e8ec` | `#1d1f24` | Page ground |
| `container` | `#ffffff` | `#2a2d33` | Cards, tiles, stages |
| `floating` | `#d3d7de` | `#40444d` | Hairlines, hover |
| `ink` / `inkVariant` | `#101114` / `#4a4f59` | `#f5f6f8` / `#bcc1ca` | Text |
| `outline` | `#5d636f` | `#9aa0ab` | Control borders, placeholders |
| `good` / `amber` / `error` | text-safe green, brown, red | lighter versions | Status text on plain ground only |
| `body` / `key` / `onBody` / `onBodyDim` | same in both | | Black plastic, unlit sticker, text on them |
| `go` / `stop` | `#12b65a` / `#ff7a1f` | same | Verdict floods, always with `body` text |
| `cube.u d f b r l` | the six stickers | same | Pictograms, page colours |
| `look` / `turn`, `lineCross` to `linePll` | darkened to pass on white | lighter | Chart lines |

Radii: 18px cards, 13px stickers, 10px controls. All text pairs above pass WCAG AA.

The look is light unless the solver picks dark (rail, or the moon on phones). It is kept in this browser (`smartcube.look`) and set before the first paint in `index.html`.

## Parts

| Part | File | Note |
|---|---|---|
| Shell: rail on desktop, black bar and bottom tray on phones | `src/components/shell/` | Holds connect, reset and battery. A connection failure is a line across the top of the page |
| `Band`, `PageHeader`, `pageFrame`, buttons | `src/components/ui/Page.tsx` | The band is full width; children of `pageFrame` sit in one centred column |
| `Stage`, `big`, `clock`, `say` | `src/components/train/Stage.tsx` | Every trainer happens in one stage: cube on the left, words on the right |
| `Moves`, `WayBack` | `src/components/ui/Moves.tsx` | The only way a run of turns is drawn |
| `Cue`, `SideKey`, `SkipHint` | `src/components/ui/CubeCue.tsx` | What a turn does |
| `Face` | `src/components/ui/Face.tsx` | Nine stickers as a pictogram. Each trainer has one in `trainers.ts` |
| `tray`, `tile`, `TurnTrace` | `src/components/coach/` | The trace is white while turning, a thin orange line where it stopped |

`Cube3D` renders every full-size cube. Each one holds a WebGL context, so grids use `CasePreview` and `LastLayerDiagram`.

## Copy

Active voice, sentence case, the same verb through a flow. No uppercase labels, no em dashes, no middle dots between facts. A control says what happens. Empty states say why and the one action that fills them. Errors say what happened and what to do.

## Quality floor

No horizontal scroll at 390px, targets 44px or more, a visible 3px focus ring, `prefers-reduced-motion` respected (the solve replay on Coach stands still at the stop), zero console errors.
