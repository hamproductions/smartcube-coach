# Design system: Stickerless

Binding rules for this app's interface. Tokens live in `panda.config.ts`, the six page colours in `src/app/look.ts`. The interface is made of the cube's own parts: black plastic that holds coloured stickers. It replaced the near-black look with one green accent on 2026-12-25.

## Reading

Reading this as: practice app for one speedcuber holding a cube at arm's length, in a stickerless cube-plastic language, dial ENERGY 3 / RHYTHM 2 / MOTION 2.

The app has three parts. **Coach** is practice with the cube in both hands (today, solve, train, stats). **Sheets** are cheat sheets: one look, then back to the cube. **Browse** is the knowledge base: guides, every case, words, and solves to read. Coach is read past a moving cube, Sheets at a glance from the desk or on paper, Browse sitting still.

- **ENERGY 3.** The page has to be readable past a moving cube, so colour fills areas and headings are heavy.
- **RHYTHM 2.** Every page is one screen with one thing on it, in the middle of the same grey ground: a clock on Solve, one case on Train (black), one task on Coach, one number on Stats, tiles on Sheets and Browse. No banners and no sentence that explains the page. The rest waits behind one dim line at the foot (`OneThing`, `Sheet`) or one tap deeper (`PageHeader` with a way back).
- **MOTION 2.** Two motions only: a flood when the state changes, and one replay of the solver's own solve that plays once and rests on the stop. Nothing loops and nothing fades in on scroll.

One thing leads each screen: the start button on Coach, the clock on Solve, the cube in a trainer, the averages on Stats.

## Why it looks like this

| Decision | Reason |
|---|---|
| One bar with five pages and a menu | The same keys in the same order along the bottom of a phone and down the side of anything wider. Two rows and a second bar took a quarter of a phone from the cube |
| Train has no light ground | It is looked at while turning. The three trainers it follows are dark too, and stickers read fastest on black |
| Six hues | They are the cube's own six, one per page. Settings is not a page to go to, so it is the grey plastic inside. A page shows its own hue plus the state colours and, on Stats, the chart lines. All six meet only on the cube, in pictograms and in the rail |
| Nine-sticker signs in the rail | A cuber reads a face pattern faster than a generic icon, and they come from the same part as the trainer signs |
| Rubik | Drawn for a cube project, and its heavy weights stay legible from a metre away |
| 18, 13 and 10px corners | Three levels: a card, a sticker, a control. Taken from how a stickerless cube's pieces are rounded. No pills |
| Cards only where things are separate | One card is one thing to do or one solve. Text and settings sit on the page |
| No shadows, glass, glow or background pattern | Black gaps already separate things, as on the cube |

## Rules

1. **Six pages, six faces.** Coach yellow, Solve green, Train orange, Stats blue, Sheets white, Browse red. Settings is grey, the colour of the plastic inside. The page colour (`face`, text on it `onFace`) fills the active choice in a group, the next turn to make and the one main button.
2. **Colour is read from the corner of an eye.** The solver looks at the cube, not the screen, so state fills an area: yellow (`cube.d`) is "your turn", green (`go`) is right or clean, orange (`stop`) is wrong or stopped, plain is setting up. It is always said in words too.
3. **Black plastic groups things that belong together.** A `tray` (`body` ground, 4 to 6px gaps) holds stickers: the rail, segmented choices, the session tiles, the week, progress marks. No outlines around everything, no drop shadows, no hard offset shadows.
4. **Read from arm's length.** Instructions and verdicts use `big` or `spoken`, the clock uses `clock`, turns are 26px or more. Body text is 15px or more.
5. **One typeface: Rubik**, drawn for Chrome Cube Lab so each letter sits in one cubelet. Weights 400 to 800. Numbers use the same face with tabular figures; turns line up by spacing, not by a monospace font.
6. **Hands stay on the cube.** With a cube connected, anything done during practice has a turn that does it. See "The cube as a remote" in `docs/redesign/trainer-flows.md`. A button that a turn also fires says so (`Cue`).
7. **Every colour, radius and space comes from a token.** Panda `css()` only. Text on a flood uses the light tokens: put `light` on the flooded element, and `onFlood` on green or orange.
8. **A case is a picture.** Lists, filters, tips and plans show it. Numbers next to a set or stage are always counts or seconds and say so. It is seen from the side its algorithm starts from (`heldSetup`).
9. **Never call a screen done without looking at it** at 1440x900, 1280x680, 820x1180 and 390x844, in light and dark.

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

The look is light unless the solver picks dark (menu). It is kept in this browser (`smartcube.look`) and set before the first paint in `index.html`.

## Parts

| Part | File | Note |
|---|---|---|
| Shell: one bar | `src/components/shell/` | Keys without tiles: a sign and a word, the open page in its colour. The last key is the menu and shows the battery. It leaves while the hands are busy. A message is one small line over the page, so nothing under it moves |
| Sheet | `src/components/ui/Sheet.tsx` | What a page keeps behind one tap: from below on a phone, at the side on anything wider |
| `OneThing`, `PageHeader`, `pageFrame`, buttons | `src/components/ui/Page.tsx` | One screen with a foot line; or a small name with a way back over a centred column |
| `SheetFrame` | `src/components/sheets/SheetFrame.tsx` | Title, print and the way back on every sheet |
| `AlgText` | `src/components/ui/AlgText.tsx` | An algorithm to read, with a gap between the runs a hand does in one motion |
| `Filmstrip` | `src/components/ui/Filmstrip.tsx` | An algorithm to picture in the head: the cube after each motion of the hands and what left its place |
| `HandStrip`, `HandPicture` | `src/components/ui/HandPicture.tsx` | An algorithm in the hands, one picture for each motion: the turning layer in yellow with its direction, the finger or wrist that turns it in the page's colour, the thumb as a short bar on the cube. The next turn is framed |
| `CubePicture` | `src/components/ui/SlotDiagram.tsx` | The cube from above one slot, with nothing behind it. A far sticker lies loose beside the top edge, and only when it says something about the case |
| `MindMap`, `FlowChart` | `src/components/browse/maps/` | A set as families round its name with each case's relatives, and as questions with picture answers. Lines are measured from the page by `useLinks` |
| `Stage`, `big`, `clock`, `say` | `src/components/train/Stage.tsx` | Every trainer happens in one stage: cube on the left, words on the right |
| `Moves`, `WayBack` | `src/components/ui/Moves.tsx` | The only way a run of turns is drawn |
| `Cue`, `SideKey`, `SkipHint` | `src/components/ui/CubeCue.tsx` | What a turn does |
| `CaseTag`, `CasePicture` | `src/components/ui/CaseTag.tsx` | The only way a case is named: its picture, plus its name when cubers have one. Never a number |
| `Face` | `src/components/ui/Face.tsx` | Nine stickers as a pictogram. Each trainer has one in `trainers.ts` |
| `tray`, `tile`, `TurnTrace` | `src/components/coach/` | The trace is white while turning, a thin orange line where it stopped |

`Cube3D` renders every full-size cube. Each one holds a WebGL context, so case pictures are SVG (`LastLayerDiagram`, `SlotDiagram`, `LastSixDiagram`), yellow on top and green in front like the cube in the hand.

## Copy

Active voice, sentence case, the same verb through a flow. No uppercase labels, no em dashes, no middle dots between facts. A control says what happens. Empty states say why and the one action that fills them. Errors say what happened and what to do.

The coach says "you do this" only when at least 12 of the solver's recent solves were read and more than half show it (`habitWhy` in `src/coaching/compose.ts`). Without that it gives the instruction alone. No number appears without the solves it was counted from.

## Quality floor

No horizontal scroll at 390px, targets 44px or more, chips that scroll instead of shrinking, a visible 3px focus ring (inside the tile on the rail, 6px in on the lit one), a visible label on every field, `prefers-reduced-motion` respected (the solve replay on Coach stands still at the stop), zero console errors. A button that has nothing left to do is `aria-disabled`, so it keeps the keyboard's place. During a coach session the phone's bar gives its room to the cube.
