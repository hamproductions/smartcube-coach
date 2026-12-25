# Current task: none open. Last finished: coach, sheets and browse

Finished and live on 2026-12-25 with commit `a024369`: https://hamproductions.github.io/smartcube-coach/. Nothing is half done in the working tree.

## First next action
Ask the owner which of these comes next, in this order of use to a CFOP solver on the way to sub-10:
1. **Summer variation.** It is in none of the case lists. Find a source with a licence that allows copying, add the set next to `WVLS`, then it gets case pages, filmstrip and finger tricks by itself. The sheet and map need an entry in `src/sheets/algorithmGroups.ts` and `src/components/browse/maps/MapsPage.tsx`.
2. **Sheets and maps for ZBLS and ZBLL.** They have case pages, filmstrip, finger tricks and drills. 303 and 472 cases do not fit one page, so they need one sheet for each group.
3. **Newer solves.** acubemy solves after 20 November 2026 are missing. A new export needs the owner's login. csTimer solves were not merged.

## What is there
| Part | Where |
|---|---|
| Coach: daily session run from the cube, road to sub-10, cases being fixed. Each part links to its guide and sheet | `src/coaching/`, `src/components/coach/`, `src/knowledge/forCoach.ts` |
| Sheets: nine, with the solver's own algorithm first where solves show one | `src/sheets/`, `src/components/sheets/` |
| Browse: search, 26 guides, 69 words, every case, maps, saved solves | `src/components/browse/`, `src/knowledge/` |
| Filmstrip and finger tricks on every case page | `src/domain/filmstrip.ts`, `src/domain/hands/` |
| Look and rules | `docs/design-system.md` |
| What works and how it was checked | `docs/feature-status.md` |
| Where copied behaviour comes from, and traps in upstream data | `docs/research/reference-findings-2026-08-03.md` |

## Decisions
| Decision | Why |
|---|---|
| Three parts: Coach, Sheets, Browse | They match three moments: turning, a quick look, reading |
| The solver's own algorithm first, the book one next to it | A sheet that shows other turns than the hands know is no use at a glance |
| A case is a picture, never a catalogue number | A picture is what the solver recognises |
| No back sides on cube pictures. A far sticker lies loose, and only when it says something | Folded-up sides made the cube look like an open box |
| Six page colours are the six faces, Settings is grey | Where you are is readable without reading |
| Yellow is your turn, green right, orange stopped | The solver watches the cube, not the screen |
| The redrawn app icon in cube colours stays | Confirmed by the owner on 2026-12-25 |

## How it was checked
- All tests, type check and build passed in the deploy run for `a024369`. 25 pages of the live site opened in a fresh browser without errors.
- One independent review with 10 findings. Everything it confirmed is fixed. `handModel.ts` stays one file of 723 lines because it is a port.
- Earlier the same day: two review rounds of the redesign and the design gate, all findings fixed.

## Not checked
- Anything new with a real cube, and finger tricks with real hands.
- Text contrast on Sheets, Browse and Maps. Keyboard use on most of them. F2L and COLL in print.
- Whether the coaching lowers averages. That needs weeks of use.

## Facts the coaching rests on
- Last 100 imported solves: 18.7 s, 7.2 s of it in pauses over half a second, 72 turns, 6.3 turns a second while turning. The next step is sub-17 and pauses are the largest gap.
- Algorithm pace runs from 112 ms a turn (T perm) to 238 (Aa perm), so speed drills aim at 15% under the solver's own usual.
- Fewer cube rotations are not coached: the cube reports turns, and rotations can only be guessed from them.
