# Current task: path off acubemy, and the phone app investigation

Branch `native-investigation`, started 2026-12-26. Nothing here changes the live app. Sync and `src/storage/` belong to branch `personal-sync`.

## First next action
The phone app is real and lives in `phone/`: GitHub builds the Android and iPhone files on every push to `main` (`.github/workflows/apps.yml`) and the Install buttons on the website lead to them (`src/pwa/install.ts`). Turns are drawn at once (section 4c of `docs/research/phone-app-2026-12-26.md`). Open checks, not blocking: the owner's feel for the turns with the real GAN i4, the Android app on the Pixel 3a XL, SideStore on an iPhone.

Open next steps: sign-in and sync inside the phone app (its redirect address has to be registered with the sync service first; until then the app hides that part and keeps its own solves), a faster start, reconnecting by itself, keeping the screen awake. For one tap installs on iPhone without a helper app: the paid Apple program and TestFlight, the owner's decision. Restore from a backup is open: agree with the sync work before starting it.

## State
| Item | State |
|---|---|
| Ranked gaps, history, switch plan | Done: `docs/replace-acubemy.md` |
| Targets, constraints, options | Done: sections 1 to 3 of the research note |
| Web shell prototype (test page, whole app, whole app without the wait) | Builds and runs |
| Expo prototype | Builds and runs without EAS and without an Apple account |
| Measurements of the phone builds | Done on the iPad: 744 turns for each version, five cold starts each |
| Baseline in Chrome | Done: five runs in `prototypes/phone/results/` |

## Found on the way, not fixed here
- Reconnecting after a drop is not connected to anything (`src/device/reconnect.ts`).
- The acubemy import leaves out 409 solves by session name, and rotation data.

## Next after this, from before
Summer variation, sheets and maps for ZBLS and ZBLL, newer solves. All three wait for the owner's order.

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
