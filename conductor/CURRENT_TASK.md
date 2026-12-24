# Current task: the coach as the front of the app

## Outcome wanted
A complete coaching feature inside the app that the owner wants to come back to, with no friction: open, connect, turn. Uses the acubemy history. Design choices were delegated. Push to `main` is authorised for this job once checked.

## State
- Built: `#/coach` (home, session, end), coach line under every solve on Solve, history import on home and in Settings. Logic `src/coaching/`, screens `src/components/coach/`. Flow and progress rules: `docs/redesign/trainer-flows.md`, section Coach.
- Commits on `main`: `4d76ccb` (hands-free recording of 4 Dec), `676d43b` (the coach), then a test fix: the keyboard timer tests now wait for the Solve page, which is no longer the start page. Pages deploys from each push.
- Second review of the fixes: 7 more, all fixed (a cube reconnected outside the session, a drop seen from another page, cases drilled daily never closing, late redirects, sessions from earlier days, penalties lost on re-import, end-screen wording). The two-round limit is reached; the last seven fixes were checked by tests and in the browser, not by a third reviewer.
- First independent review: 11 findings, all confirmed and fixed (dropped cube during real solves, first alignment turn missing from the shown algorithm, a single drill replacing an unfinished session, wrong day-done, trainer reps on the case board, coach reps in drill counts, an unsupported claim about where time goes, reps needed to move up, way back after two wrong turns, deleted imports returning, personal details in this file).

## Design choice
| Option | Verdict |
|---|---|
| One session a day, one button, run from cube turns | Chosen. The owner only wants to turn the cube, and wants drills, not numbers |
| Dashboard with progress cards | Rejected. Shows statistics and leaves the choosing to the owner |
| Only a coach panel on Solve | Rejected as the whole answer, kept as a part: it reacts to solves but never sets up a drill |

The app opens on Coach, not Solve, so practising is the default. The stop line (whole when turning never stops, broken where it did) carries the feedback. No streak counter and no reminders: the week strip shows practice days without punishing a missed one. UIZZE free search gave only app icons for this kind of screen, so there is no external screen reference (access gap); the repo moodboard and design system were used.

## Facts the coach rests on
- History: 3,572 solves imported of 3,984. Left out: one-handed and slow-practice sessions, and 6 without move data. The file is served only by the local dev server to local requests, and is git-ignored. The public site has no copy; there the export file is picked by hand.
- Cases are ranked by time lost against the owner's own pace per turn. First version used absolute time and wrongly put long G perms on top.
- The owner's own algorithm is read from raw turns in every hold (58 of 58 cases recognised) and written back with wide moves. acubemy's notation carries stray rotations and cannot be used for this.
- The live analyser ends the cross before the last bottom-layer alignment, which hid the pause after the cross. `readSolve` corrects for it. Agreement with acubemy on a 72-solve sample: same stops in 65, stop before the first pair found in 50 of 52 (before the fix 48 and 26 of 46).

## Defects fixed on the way
- A perm on a white cross was named "PLL skip" (`reconstruction.ts`, `ANALYSIS_VERSION` 7).
- `panda.config.ts` had no font weight tokens, so every semibold and medium in the app rendered as normal weight.
- Reading the whole history took 1.1 s on every page and after every solve; `src/storage/recordCache.ts` keeps it in memory, in step with writes and other tabs.

## Checks
- Browser, headless, recorded GAN i4 plus scripted turns through the real tracker: full short session, wrong turn and way back, stop seen in real time, reload and resume, end screen, coach line on Solve, replays of recorded acubemy solves with the same verdict as the import. 1440x900 and 390x844, no overflow, no page errors. All pages settle under 0.4 s with the full history.
- Tests: `src/coaching/**/*.test.ts` including two real QiYi captures.

## Not proven
- Nothing here has run on a physical cube.
- Whether it lowers averages: needs weeks of use.
- acubemy solves after 20 Nov 2026 are missing; a new pull needs the owner's login. csTimer solves were not merged.

## Earlier work
- Coaching analysis of 1000 solves: `docs/coaching/acubemy-1000-2026-11-20.md`. Drill list: `#/train/plan`, `docs/coaching/drills.md`.
- Hands-free recording for an agent-led session: `http://127.0.0.1:5173/?coachSession=1#/solve`, saved under `data/coaching-sessions/`.
- GAN i4 connects without a MAC prompt (`src/device/ganMacProbe.ts`), still unverified on hardware.
- UI overhaul: `docs/HANDOFF_2026-11-04-redesign-and-training.md`.
