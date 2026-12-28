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
| The cube | While scrambling, or when the time is closed |
| Connect | Once, and only without a cube |
| New scramble | A sign beside the line. During a solve a touch shows "Drop this one" |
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
