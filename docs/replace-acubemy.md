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

| # | Gap | State today | Done when |
|---|---|---|---|
| 1 | **Reconnecting after a drop** | `src/device/reconnect.ts` decides when to retry, but only its own test imports it. After a drop the app shows "Cube disconnected" and waits for a click. The browser's cube picker comes back every time | A dropped cube is live again without a touch and no turn is lost silently |
| 2 | **Proof on the solver's own GAN i4** | No live solve from it is on record. The one real session that was started on 2026-12-04 has no cube and no events. Tests replay a library capture of another i4 and the older QiYi | One sitting of 50 solves on the real cube with no missed turn, no wrong time and no reconnect by hand |
| 3 | **Turns shown late while solving** | `src/device/cubedex/moveTracker.ts` holds every turn for up to 100 ms in case it is half of a slice move, and shows it when the next turn or the timeout comes | The turn is drawn at once and corrected afterwards if it was a slice |
| 4 | **Phone** | None. iPhone and iPad browsers have no Web Bluetooth. acubemy has had an app since April and works offline since 2.8.0 | See `docs/research/phone-app-2026-12-26.md` |
| 5 | **Solves in one safe place** | One browser's storage on one device | The sync at personal.ham-san.net, built in its own branch |
| 6 | **Full history** | 3,572 of 3,984 solves come in. 409 are left out by session name, 3 have no usable turns. Rotation data of 1,644 solves and the session names are dropped. Penalties are not in the export file, only in the account data | Every solve comes in with its session, penalty and rotation data, and slow and one-handed solves do not count in the averages |
| 7 | **Sessions** | The solve page averages every stored solve together, so slow solves would spoil the average | A session can be chosen, and one can be kept out of the statistics |
| 8 | **New acubemy solves until the switch** | Export and import by hand. Export is part of acubemy's paid plan | See below |

Not needed to switch: tournaments, matches, daily scramble, other puzzles, video sharing.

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

The November export was fetched through the account's own web interface with a script. acubemy's terms (section 1) forbid reverse engineering its website or services without permission, so this is not the plan for the future, and neither is a reader that fetches new solves on a schedule.

**Changes to the importer**, all in `src/coaching/history/acubemy.ts`:

1. Keep every session with its name, and mark slow and one-handed sessions as left out of the averages.
2. Store the rotation samples in the existing `gyro` field.
3. Ids stay `acubemy-<solve_id>`, so importing twice or on two devices never doubles a solve.

Penalties are not in the export file. In the newest 1,000 solves one had a penalty, so that can be corrected by hand.

**Check after the import:** as many solves stored as the file holds, and the same best single, ao5, ao12 and ao100 as acubemy shows.

## New solves until the switch

Keep the overlap short instead of building a bridge. Once points 1 to 3 of the table are done, new solves are made here, and acubemy is only the fallback. Whatever was solved there in between comes over with the one final export.

## Order of work

1. Draw turns at once, reconnect by itself, keep the screen awake. All three can be proved by replay.
2. One sitting with the real GAN i4 in Chrome on the Mac. This is the first real proof and decides whether anything else matters yet.
3. Import with sessions and rotation data, then the sync.
4. The phone app.
5. Two weeks with this app as the first choice. Then the final export from acubemy, and the switch.
