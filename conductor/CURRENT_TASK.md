# Current task: path off acubemy, and the phone app investigation

Branch `native-investigation`, started 2026-12-26. Nothing here changes the live app. Sync and `src/storage/` belong to branch `personal-sync`.

## First next action
The owner tests the shell on the iPhone 12 mini with the GAN i4, steps in `prototypes/phone/README.md`. Then finish section 5 of `docs/research/phone-app-2026-12-26.md`. The side by side run of shell and Expo is dropped unless the phone test misses the targets: the Mac was never idle long enough. The Android APK of the same page (`prototypes/phone/shell/apps/cube-coach-test.apk`, not in git) is installed on the Pixel 3a XL since 2026-12-27; it starts without a crash behind the lock screen, and its page and Bluetooth are unseen until the owner opens it. The iPhone can be installed from the command line: Xcode on this Mac already has the owner's free personal team, so only the cable, an unlocked phone and the owner's word are missing. The case averages fix is live since 2026-12-27 (`5771c28`), and the public page is the one synced app since `ba8ec38`. Restore from a backup is open: agree with the sync work before starting it. The iPhone project and the APK are both built from `658a1c7`.

## State
| Item | State |
|---|---|
| Ranked gaps, history, switch plan | Done: `docs/replace-acubemy.md` |
| Targets, constraints, options | Done: sections 1 to 3 of the research note |
| Web shell prototype (test page, whole app, whole app without the wait) | Builds and runs |
| Expo prototype | Builds and runs without EAS and without an Apple account |
| Measurements of the phone builds | Short trials only, no valid comparison |
| Baseline in Chrome | Done: five runs in `prototypes/phone/results/` |

## Found on the way, not fixed here
- Every turn during a solve is held for up to 100 ms before it is drawn (`src/device/cubedex/moveTracker.ts`).
- Reconnecting after a drop is not connected to anything (`src/device/reconnect.ts`).
- The acubemy import leaves out 409 solves by session name, and rotation data.
- Case averages can use the wrong attempts after a page reload: `caseAverages` (`src/domain/training.ts`) and `caseRunning` (`src/components/train/cases/ReviewTable.tsx`) order attempts by `endedAt`, which is `performance.now()` and restarts on every load. Order by `recordedAt`; attempts from before 2026-11-20 may lack it and need a fallback.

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
