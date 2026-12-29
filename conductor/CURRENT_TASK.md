# Current task: everything the owner still opens acubemy for

Live since 2026-12-30, 04:26: `fcff96b`, version 1.0.22, new texts in the app's messages, native part as in 1.0.21. Its phone pages are `1d852a21d668`. GitHub had no Mac, so the iPhone file was made from the released 1.0.21 with the new pages. The emulator check of run 22 broke off before the app was installed. Way back for the website: `gh run rerun 52590808002` (1.0.21); phones follow it.

Before it, 04:00: `798a43f`, version 1.0.21 (`docs/releases/1.0.20.md`, both numbers). The phone app updates itself, saving and printing work inside it, and every tap answers at once. The version is the run number of `apps.yml`.

1.0.21 was looked at live with 2,000 made-up solves stored by 1.0.19: all unchanged, a solve with a simulated cube and one by hand are counted, 64 of 64 files for the phone app have the right checksum.

## Open
- 1.0.21 or later has to be installed once by hand. Later versions come by themselves. An installed 1.0.21 gets the pages of 1.0.22 this way, which is the first proof on a real phone.
- Not tried: the dialogs for saving and printing on a phone.
- The paid Apple account with TestFlight, recommended in `docs/research/phone-updates-2026-12-30.md`, section 5.
- The branches `check/1.0.19`, `check/taps` and `check/updates` to `check/updates-5` on GitHub are no longer needed.

## First next action
Wait for the owner's own solves. No further drill before that. The owner's first solves and drills with the real cube decide what comes next; numbers and reasons are in `docs/research/cross-2026-12-28.md`, `pairs-2026-12-28.md` and `finger-tricks-2026-12-28.md`. A dropped cube, a wrong reset or a vanished time comes first.

After a day of use read the connection log from the iPad (`smartcube-coach:connection-log`, or Settings, Diagnostics): `dropped` entries are faults, and `rested` entries followed at once by `connected` ones mean that the cube does not go to sleep. By 22:53 on 28 December the owner had not opened the app since 1.0.9.

Every gap of `docs/replace-acubemy.md` is closed except the newer acubemy solves, which need a file only the owner can get: free by writing to acubemy, or with their Premium plan. Not tested yet: the app on an iPhone or an Android phone, and the gyroscope in Train with a real cube.

Phone app: `phone/`, built by GitHub on every push to `main` and then started in an emulator there (`.github/workflows/check-android.yml`). Restore from a backup is open: agree with the sync work before starting it.

## Looked at next, after the version with the cube in every moment
Two timing suspicions from the review of `573b0a8`, not proven and left alone:
- `capture.ts`, `judging`: a turn that waits behind another one is already in the tracked cube. When a new scramble is made in these few milliseconds, the turn may count twice. After a cancel the stillness timer heals it.
- `CubeConnection.tsx`, `restartLostScramble`: it does not look again after the scramble is made. A solver who is back on the path by then still gets a new one, and the next turn can be called wrong.

## Release, after the owner's word
1. `git fetch`; merge `origin/main` if it moved, then the full tests again. The last commit must not say `[skip ci]`.
2. One push to `main` with everything in it. GitHub tests and publishes the website, builds both phone apps, and starts the Android one in an emulator, which also opens the sign-in address.
3. Look at the public page at 390 px: old solves still there, one simulated solve, then with the test account against a local copy of the account service.
4. Way back: in the notes of each release, `docs/releases/`.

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
