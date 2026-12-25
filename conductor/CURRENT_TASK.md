# Current task: new interface, hands on the cube, fuller coaching

## Outcome wanted
The coach app should look and feel like a real app: a full interface redesign (the first coach release kept the old look), every feature usable with a cube in both hands, and coaching that covers what sub-10 needs. Design choices were delegated. Push to `main` is authorised for this job once checked.

## State
- Interface: "Stickerless", `docs/design-system.md`. All six pages and 13 trainers rebuilt, light and dark.
- Cube as a remote: `src/device/cubeRemote.ts`, rules in `docs/redesign/trainer-flows.md`.
- Coaching added: `form.ts`, `road.ts`, `demo.ts`, case goals (`whole`, `pace`, `short`) and the `look` block in `compose.ts`, `feedback.ts`, `run/engine.ts`.
- Earlier coach release: commits `4d76ccb` to `1f4fb06`.

## Design choice
| Option | Verdict |
|---|---|
| Stickerless: black plastic holding coloured stickers, one cube colour per page, state shown as a flooded area | Chosen. It comes from the object itself, looks like nothing else in the reference set, and a flooded area can be read while the eyes are on the cube |
| Keep near-black with one accent and polish it | Rejected. That is the look that was rejected as generic, and it is what cubedex and acubemy already look like |
| Light paper scorecard look | Rejected. Calm and readable, but says nothing about state from a distance |

| Decision | Why |
|---|---|
| Six page colours are the six faces | There are six pages. Where you are is readable without reading |
| Yellow is your turn, green right, orange stopped | The solver watches the cube. Words repeat it for anyone who does not see the difference |
| Rubik for all text | Drawn for Chrome Cube Lab (googlefonts/rubik README), open licence, bundled, has the weights for arm's-length reading |
| Side rail instead of a top bar | Gives the height back to the cube and the clock |
| Light by default, dark one press away | Black cube bodies stand out on light ground. The switch covers dim rooms |
| Home replays the solver's own stop | Shows the habit instead of describing it. No statistics |

UIZZE's free search returned app icons only, no screens, for four queries on the web and iOS filters (access gap). References used: the repo's acubemy, csTimer and cubedex captures for layout order, not for style.

## Facts the coaching rests on
- Last 100 imported solves: 18.7 s, 7.2 s in pauses over half a second, 72 turns, 6.3 turns a second while turning. Next step on the road is sub-17 and pauses are the largest gap. Matches the November report.
- Algorithm pace runs from 112 ms a turn (T perm) to 238 (Aa perm), so speed drills aim at 15% under the solver's own usual.
- `crossAlignment` always counted the first turn of the first pair as part of the cross, which put the "cross" mark one turn late in the stop line. Fixed.

## Checks
- `bun run test`: 876 of 876. Type check clean. Production build served from `/smartcube-coach/` opens, keeps the dark switch over a reload, no page errors.
- Browser, headless, recorded GAN i4 plus injected turns through the real tracker: all 13 trainers without touching the page, a whole coach session including spot-it, end screen, Solve. Four window sizes, both themes for the main pages.

## Review
- First independent review of `e0c387f`: 13 defects, all confirmed and fixed (orientation answers on an unsolved cube, skip triggered by the last setup turn, end-screen wording against the verdicts, no way out of a running solve, look limit read from the oldest solves, top turn after a case called wrong, hidden solution in the short-way drill, same two short-way cases every time, checklist going back, time attack skip, turns below the fold on phones, half turns counted twice in the cross trainers, pacer not stopping). Each has a test or was re-run in the browser.
- Second review of the fixes: all 13 confirmed fixed, 5 new ones found and fixed (orientation replay drawn from a solved cube, stale round after a disconnect, a setup skip saved as an attempt, end-screen wording for mixed speed and short-way reps, pacer counting an old turn). The two-round limit is reached: these five were checked by tests and in the browser, not by a third reviewer.

## Anti-slop pass on the finished redesign
Mode `during`, from the global preference. The redesign shipped once without this gate; this pass ran it afterwards and fixed what failed:
- The coach described habits it had not measured. `habitWhy` now needs the solver's own solves, with a test.
- Stock line icons in the rail, replaced by nine-sticker signs.
- The solve replay on Coach looped forever. It plays once and has a pause button.
- Dim text under 4.5:1 in done turns, the clock's fraction and key hints. Focus ring lost on the lit rail tile.
- Targets under 44px, three fields without a visible label, no skip link, no loading state on a solve's page, dead step buttons at either end of a replay.
- Trainer chips overlapping below desktop width, caused and fixed within this pass.
- Protect local data said nothing when the browser refused. The plan claimed to be built from solves that a new browser does not have.
- Em dashes in device-check and stage-advice text, slogans in coach copy.

- Cases were labelled by catalogue number. Every case is now a picture, on every screen, filter and plan. The pictures had to be redrawn first: all COLL, ZBLL and OLLCP cases of one shape looked the same, and F2L was drawn with white on top.
- Hidden screen-reader text stretched the document, so a phone could scroll the app off its page bar.
- If a script failed to arrive the page stayed blank. `index.html` now says so and offers to load again.
- `tsc -p .` reads an empty root config. Use `bun run typecheck`.

Checked: contrast, names, targets, labels, headings and overflow on 21 routes, light and dark, 1440 and 390; overflow also at 820, 720 (200% zoom) and 320; every control on every route clicked in a headless browser, first run with no solves included.

After the pictures landed, all 15 case sets were exercised tile by tile and the changed screens clicked again. Two gate items cannot be passed by an agent: the redrawn app icon was never confirmed by the owner, and the design read was written after the first release instead of before it.

## Not proven
- Nothing here has run on a physical cube.
- Whether it lowers averages: needs weeks of use.
- acubemy solves after 20 Nov 2026 are missing; a new pull needs the owner's login. csTimer solves were not merged.
- Fewer cube rotations are not coached: the cube reports turns, and rotations can only be guessed from them.

## Open for the owner
- The acubemy password was typed into a chat in November and should be changed.
