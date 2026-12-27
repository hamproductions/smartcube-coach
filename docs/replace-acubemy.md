# Replacing acubemy: what is missing, in order of daily use

Written 2026-12-26 from the November export (3,984 solves, 2026-07-30 to 2026-11-20), acubemy's App Store history up to 2.10.6 (2026-12-21) and this app's source.

## What acubemy is used for

| Use | Evidence |
|---|---|
| Timed solves with scramble, one after another | 3,569 of 3,984 solves in the default session, 1,048 of them from 5 to 20 November on 13 days |
| Slow solves as practice | 377 solves in a session of their own |
| One-handed | 32 solves |
| Daily scramble | 6 solves. No tournaments, no custom trainings |
| Cube | GAN i4 for all 1,644 solves in November. QiYi for 2,334 from July to October |

## What is missing here, ranked

Updated 2026-12-27 on branch `coach-weeks`. 1 to 5 are live since that day, 6 since 2026-12-28. Ranked by how often it is met in daily use: 67 solves a day, one after another, both hands on the cube.

| # | Gap | acubemy | Here before | Now |
|---|---|---|---|---|
| 1 | **The cube is there when the app is, and stays** | Remembers the cube | Up to four taps at every start. After a drop "Cube disconnected" and by hand again. The phone screen goes dark during practice | Built. Known cube connects by itself in the phone app, comes back by itself after a drop everywhere, and turns made meanwhile are caught up |
| 2 | **Open and solve** | Opens on the solve page | Opens on a drill session. The tip after a solve sits below the edge of a phone screen | Built. Opens on the scramble, the tip is in sight after every solve |
| 3 | **Practice that goes somewhere** | Statistics to read for oneself | Every solve judged alone. 1,500 solves in November without a faster average | Built. After every five solves: what cost most in them, a drill for exactly that by turning, and whether it helped in the next five |
| 4 | **The same solves on every device** | One account | Sync works in the browser, not in the phone app | Live. Signing in opens the phone's browser and comes back to the app |
| 5 | **Two seconds to open** | Not measured | 1.6 to 2.0 s in the phone app on an iPad | Live. Our own part of the start is halved, see below |
| 6 | **Sessions** | Slow and one-handed solves apart | One list and one average for everything | Live since 2026-12-28. One tap on Solve: Normal, Slow or One-handed, each with averages of its own; the coach reads normal solves only. The app asks by itself when two solves in a row look one-handed. The 406 slow and one-handed solves of the export come in too, each kept apart |
| 7 | **New acubemy solves until the switch** | | By hand, one file | Open, see below |

Proof on the real GAN i4: it connected on an iPad on 2026-12-27 and five solves were saved. Reconnecting with it is not tried yet.

Not needed to switch: tournaments, matches, daily scramble, other puzzles, video sharing.

## From opening the app to the first tip

Counted in the code and on a 390 px screen, with a cube that was used before.

| | Before | Now |
|---|---|---|
| Phone app: touches to the first solve | 2 (Solve, Connect cube) | 0 |
| Chrome: touches to the first solve | 4 (Solve, Connect cube, the cube in the list, Pair) | 3 (Connect cube, the cube in the list, Pair) |
| Touches from the solve to the first tip | 1 (scroll) | 0 |

Chrome hands a known cube to a page without asking only behind a setting (`chrome://flags`), so the picker stays after a reload. Within one visit it is not needed again.

## Opening the app

`scripts/start-time.ts` opens the built phone app in headless Chrome, slowed down four times, and waits until the scramble is shown and the cube is drawn. Median of five.

| | Page on screen | First solve possible |
|---|---|---|
| Before | 0.80 s | 1.21 s |
| Now | 0.3 s | 0.6 s (three runs on the same day: 0.57, 0.57 and 0.63 s) |

Two causes. The tables of the cube solver were computed before anything was drawn; now that happens right after the first screen, and at the latest when the solver is asked for the first time. The first scramble had to be computed too; now each visit makes one random scramble for the next one. The iPad itself is not measured again: its number also holds about one second that the phone needs to start any app of this kind.

## What is already better here

- The coach picks drills from the solver's own solves and runs them from the cube.
- Cheat sheets, maps, 26 guides and every case with pictures and finger tricks.
- ZBLS and winter variation. acubemy has ZBLL since 2.7.0, as this app does.
- The data belongs to the solver. One App Store review of acubemy 2.6.1 reports 5,000 solves lost after failed saves.

## What would send the solver back

One lost solve, one cube that will not reconnect in the middle of a sitting, or a time that is wrong. Each of them outweighs every extra feature.

## Moving the history

Up to 20 November everything is already here: `data/acubemy/raw/export-all.json`, 3,984 solves with turns, stages and rotation data, kept out of the repository.

**Getting the rest.** acubemy's plan table lists data export for paying members only (acubemy.com/faq). Two clean ways:

| Way | Cost | Notes |
|---|---|---|
| Premium for one month, right before the switch, then export everything as JSON | 4.99 EUR | Fastest. One file holds the whole account, so earlier files do not matter |
| Ask support@acubemy.com for the account's data under GDPR. acubemy GmbH names this right in its FAQ | Free | Can take up to a month. The format may differ, so the importer may need a small change |

The export page, seen on 2026-12-27 in version 2.10.6: acubemy.com in a browser (the phone app has none), the person at the top right, Settings, Export Data. It asks for a login and the Premium plan. JSON and All Solves are set. "Include Raw Data & Gyro Data" is off; the import wants it on and manages without. At most the last 10,000 solves. The plan page showed a trial of 7 days in November; what it says now is only visible after a login.

The November export was fetched through the account's own web interface with a script. acubemy's terms (section 1) forbid reverse engineering its website or services without permission, so this is not the plan for the future, and neither is a reader that fetches new solves on a schedule.

**Changes to the importer**, all in `src/coaching/history/acubemy.ts`:

1. Keep every session with its name, and mark slow and one-handed sessions as left out of the averages.
2. Store the rotation samples in the existing `gyro` field.
3. Ids stay `acubemy-<solve_id>`, so importing twice or on two devices never doubles a solve.

Penalties are not in the export file. In the newest 1,000 solves one had a penalty, so that can be corrected by hand.

Checked again on 2026-12-27: no newer export is on this computer, and there is no other standing access. The next file has to come from the owner.

**Check after the import:** as many solves stored as the file holds, and the same best single, ao5, ao12 and ao100 as acubemy shows.

## New solves until the switch

Keep the overlap short instead of building a bridge. Once points 1 to 3 of the table are done, new solves are made here, and acubemy is only the fallback. Whatever was solved there in between comes over with the one final export.

## Order of work

1. Draw turns at once, reconnect by itself, keep the screen awake. All three can be proved by replay.
2. One sitting with the real GAN i4 in Chrome on the Mac. This is the first real proof and decides whether anything else matters yet.
3. Import with sessions and rotation data, then the sync.
4. The phone app.
5. Two weeks with this app as the first choice. Then the final export from acubemy, and the switch.
