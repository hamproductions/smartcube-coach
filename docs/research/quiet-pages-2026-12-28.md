# Solve and Train with nothing in the way

28 December 2026. What the two pages showed, what the reference apps leave out, and what happened to every element. Looked at with a simulated cube at 390x844, 820x1180 and 1180x820.

## What the references leave out

1. **acubemy** (guest playground): while the timer runs there is the time on a plain dark page and nothing else.
2. **acubemy** keeps "mark as solved" out of sight: a dialog once after connecting, then four turns of D. Its reset button is a setting that is off.
3. **csTimer** has no page header: scramble on top, the time, two averages under it, one bar at the bottom. Everything but the time is gone while it runs.
4. **Cubedex** has one bar, no way-to-practise buttons and no options in sight; results appear when there are some, and connecting sits in a corner.
5. **None of the three** explains on the page what to do next, and none of them has a second row of navigation.

How they narrow results: csTimer has one magnifier over the list that asks for a text pattern (time, comment, date). acubemy's history has one "Filters" button with a few choices that all start at "All", and the averages right under it (`acubemy.com/statistics`, read as a guest).

Letting go of the cube: acubemy releases its screen lock after five minutes without anybody doing anything, and has no disconnect of its own. Cubedex has neither (`src/hooks/useSmartcubeConnection.ts` of poliva/cubedex, read 28 December).

## Things to tap, before and after

Counted in the page: links, buttons and fields in sight.

| State | Phone before | Phone now | iPad sideways before | iPad sideways now |
|---|---|---|---|---|
| Solve, no cube | 17 | 12 | 31 | 12 |
| Solve, after a solve | 15 | 11 | 31 | 11 |
| Solve, scrambling | 15 | 1 | 31 | 1 |
| Solve, solving | 12 | 0 | 29 | 0 |
| Train, no cube | 19 | 13 | 31 | 13 |
| Train, cube connected | 17 | 9 | 28 | 9 |
| Train, turning | 17 | 2 | 28 | 2 |

## What happened to every element

Solve:

| Element | Now |
|---|---|
| Scramble, time, split | Stay. The time stays through the next scramble until it is closed or the next solve starts |
| The coach's tip, five marks, "Drill that now" | Stay, as text instead of a card |
| The cube | Always, since 29 December: scrambling, inspection, solve and after it, in one place |
| Connect | Once, and only without a cube |
| New scramble | A sign beside the line. During inspection and solve there is one key, Cancel |
| Kind of solves, averages, trend, list, "What to work on" | One tap away, behind the line "Normal, ao5" |
| Turns, TPS and fluency of the last solve, the line that breaks where the turning stopped | One tap away, in the whole solve behind the split |
| "Solve 33", "0 / 21", "Turn the cube to start" | Gone |

Train:

| Element | Now |
|---|---|
| The case, the time | Stay. The time can be closed |
| Set and way | One line under the time |
| The four ways, choosing cases, results, other trainers | One tap away, behind that line |
| Again, Next | Four turns, a swipe, arrow keys; two arrows beside Connect without a cube |
| Show algorithm | A tap on the case |
| The case before with its name and times | Results |

The app:

| Element | Now |
|---|---|
| A row of settings, a row of four pages and a bar of three parts | One bar with five pages and the menu, the same on every screen |
| Battery, Disconnect, "My cube is solved", Stats, Settings, light or dark, Install | The menu, the last key of the bar. With a cube the key shows the battery |

## The other pages

Second round on the same day, counted on a phone (390x844).

| Page | Screens long before | Now | Things to tap before | Now |
|---|---|---|---|---|
| Coach | 5.9 | 1 | 30 | 9 |
| Stats | 7.7 | 1 | 45 | 9 |
| Sheets | 2.4 | 1 | 15 | 15 |
| Browse | 4.8 | 1 | 41 | 15 |
| Words | 19.1 | 5.9 | 162 | 69 words to open |
| Cases | 3.2 | 1.5 | 28 | 22 |

Six of them are the bar.

| Element | Now |
|---|---|
| Coloured banners, a sentence under every title | Gone. Guides keep theirs |
| Coach: today's parts, long session, week, habits, road, drills over the weeks, cases, single drill, import of old solves | Behind the line with the small pictures |
| Coach: Pause and Play of the replay | A tap on the cube |
| Stats: solve history, kinds of solves and the question about them | Behind "32 solves" |
| Stats: solve times, split against the goal, stages, turn speed, all findings with their plans | Behind "Charts" |
| Stats: replay of the worst solve | On the finding, behind "Charts" |
| Sheets: the walls of small pictures | One picture for each sheet |
| Sheets: "Cover the algorithms", Print, the orange cases | "Cover the turns", a printer sign (at the end of the page on a phone), "Drill the 4 that cost you most" |
| Browse: seven tabs over every page | Seven tiles, and a way back on every page |
| Browse: the guide that fits the solver | One line at the foot |
| Browse: a sentence under every guide in the list | On the guide itself |
| Words: the meaning of every word | A tap on the word |
| Settings: one page of 3.9 screens | Eight rows, each opens its part. Every part has an address (`#/settings/data`) |
| Name it: a light card with a counter row and "End session" | Stickers, time and four answers on black. Another way to practise is behind the line, results are in Results |
| Maps: the second bar | One line, "What do you see?" |
| Saved solves: the form, the average number of moves | Behind "Paste a solve"; the average is gone |
| Read a solve without the Bun server: an address that could not be used | "Open the example solve" |
| Coach: "A case closes after it holds together on three different days" | "A case is done after three good days", over those cases |
| Stage analysis: "7 moves against an optimal 5" | Turns against the way the app shows |

## What the solves say

508 solves of one solver (average about 18.6 s), read with the repaired analysis:

- Pairs cost 2.4 s of a solve over the solver's own usual look and the known algorithm at the solver's own pace. OLL costs 0.2 s, PLL 0.3 s.
- 9.8 turns a solve are over the shortest known algorithm for each pair.
- Eight cases picked from any 32 solves cost 0.85 s in each of the 120 solves that followed. Eight at random cost 0.24 s, the best possible eight 1.27 s, eight of the last layer 0.17 s. Nine windows, one solver.

## A cross on white

A cube reports white on top however it is held. The pair solver, the shortest cross and the catalogue of pairs know a cross at the bottom only, and were asked about the wrong side for everyone who crosses on white. Of 128 pairs on one device 25 had a case, and the shortest ways belonged to a yellow cross. The position is now turned over first (`turnedOver` in `src/domain/crossSolver.ts`): 126 of 128 have their case. `src/domain/crossOnTop.test.ts` reads one solve both ways and expects the same answer. Stored solves are read again once (analysis 8), the newest first.
