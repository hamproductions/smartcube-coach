# Current task: coach, sheets and browse

## Outcome wanted
The coach app should look and feel like a real app: a full interface redesign (the first coach release kept the old look), every feature usable with a cube in both hands, and coaching that covers what sub-10 needs. Design choices were delegated. Push to `main` is authorised for this job once checked.

## Three parts
The app is organised as coaching, cheat sheets and a knowledge base to browse. Go given, helpers allowed, one push at the end.

| Piece | Where | State |
|---|---|---|
| Menu, addresses, colours, old Study addresses redirected | `src/app/`, `src/components/shell/` | Done, looked at on desktop and phone |
| Case seen from the side its algorithm starts | `src/domain/heldSetup.ts` | Done. V perm, 12 COLL, 6 ZBLL, 8 OLLCP, 10 VHLS and 1 ZBLS case were turned round before |
| Roux edge sets drawn, number names dropped, two repeated ZBLS cases removed, two starter inserts corrected | `LastSixDiagram`, `defaultAlgs.ts`, `training.ts` | Done |
| Guides and words | `src/knowledge/` | Done: 26 guides, 69 words, each guide with sources, checked by `knowledge.test.ts` |
| Algorithm sheets (PLL, OLL, F2L, COLL, winter) | `src/components/sheets/algorithms/`, `src/sheets/algorithm*.ts` | Done. PLL prints on one page, drills open with the right cases |
| Skill sheets (inserts, PLL from two sides as a two-sided sheet, cross, triggers) | `src/components/sheets/skills/`, `src/sheets/skill*.ts` | Done. The two-sided sheet prints on exactly two pages, each case in the same place on both |
| Browse: front page with search, guides, cases, words, saved solves | `src/components/browse/` | Done |
| Maps: mind map and flowchart for PLL, OLL, F2L, COLL, winter | `src/components/browse/maps/`, `src/domain/caseRelatives.ts` | Done |
| Filmstrip and finger tricks on every case page | `src/domain/filmstrip.ts`, `src/domain/hands/` | Built. Not tried with real hands |
| Coach, trainers and solve breakdown link to sheets, guides and cases | `src/knowledge/forCoach.ts`, `trainers.ts`, `pieces.tsx` | Done |
| COLL names corrected to the real shape (28 of 40 were wrong), `Rw` notation read, combined cube turns read in the right order | `algorithmCatalogue.ts`, `notation.ts`, `faceTurnsOnly.ts` | Done, each with a test |
| Independent review | brief in `data/briefs/review.md` | One round: 10 findings. Fixed: drills of sets that were not built yet opened empty, filmstrips of back and left slots turned the cube round, PLL filmstrips did not show what moves, two finger tricks against the cited guide, one instruction for all slice turns, one false line in a guide, no reaction for seconds after a Drill press, a source that did not cover its guide, one misdescribed source, two names for the same PLL groups. Left: `handModel.ts` stays one file of 723 lines because it is a port |

Open:
- Summer variation is not in the app. The case lists it uses have none, so it needs a source first. ZBLS and ZBLL have pictures, filmstrip, finger tricks and drills, but no sheet and no map.
- Finger tricks follow a model and one written guide. Nobody has tried them by hand.
- Not measured: contrast on the new pages. Seen in dark: the maps, Browse, one guide and the sheets. Keyboard tried on one map only.
- `F2lCubeDrill.test.tsx`, "blocks completion on give-up", depends on timing and fails when the machine is overloaded.

Decision: solver's own algorithm first. Sheets and case pages show the algorithm read from the solver's solves next to the book one, because a sheet that shows a different one than the hands know is no use at a glance.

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
