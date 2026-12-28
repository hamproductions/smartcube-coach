# Current task: everything the owner still opens acubemy for

Live since 2026-12-28, 23:07: `8148d88`, version 1.0.12 (Train with the solver's own dearest cases, the cross that is covered, the way "Covered", one look for every page, pairs of a white cross read the right way up). Website, Android and iPhone have the same version. Way back: `4cca394` (1.0.9). The version is the run number of `apps.yml`; builds made by hand for the iPad count too, so check the number before a release.

## First next action
On `coach-next-2` and on the owner's iPad as 1.0.15 since 29 December 2026, not public: the covered cross that goes on into the first pair, finger tricks from solvers as pictures, four pairs with the easy ones first, the coach that sees a stuck pair in real solves, and the repair of the four turns that start the coach's drill (broken in the public 1.0.12). 1.0.16 is prepared from this branch and waits for the owner's word: notes and the two ways out in `docs/releases/1.0.16.md`, files outside the repository under `data/releases/1.0.16/` in the main checkout. It also holds eight repairs that 1.0.15 on the iPad does not have. 13, 14 and 15 are used up on the iPad. The owner's first solves and drills with the real cube decide what comes next; numbers and reasons are in `docs/research/cross-2026-12-28.md`, `pairs-2026-12-28.md` and `finger-tricks-2026-12-28.md`. A dropped cube, a wrong reset or a vanished time comes first.

After a day of use read the connection log from the iPad (`smartcube-coach:connection-log`, or Settings, Diagnostics): `dropped` entries are faults, and `rested` entries followed at once by `connected` ones mean that the cube does not go to sleep. By 22:53 on 28 December the owner had not opened the app since 1.0.9.

Every gap of `docs/replace-acubemy.md` is closed except the newer acubemy solves, which need a file only the owner can get: free by writing to acubemy, or with their Premium plan. Not tested yet: the app on an iPhone or an Android phone, and the gyroscope in Train with a real cube.

Phone app: `phone/`, built by GitHub on every push to `main` and then started in an emulator there (`.github/workflows/check-android.yml`). Restore from a backup is open: agree with the sync work before starting it.

## Release, after the owner's word
1. `git fetch`; merge `origin/main` if it moved, then the full tests again. The last commit must not say `[skip ci]`.
2. `git push origin coach-next-2:main`. GitHub tests and publishes the website, builds both phone apps, and starts the Android one in an emulator, which also opens the sign-in address.
3. Look at the public page at 390 px: old solves still there, one simulated solve, then with the test account against a local copy of the account service.
4. Way back: `8148d88`. How, for the website and for phones: `docs/releases/1.0.16.md`.

An update keeps the data of an installed app: the iPad's app (its own app id, `phone/install-ios.sh`) still had its solves after several installs over it, and the Android file has the same key and id as before. Installing on a device needs the owner's word each time.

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
