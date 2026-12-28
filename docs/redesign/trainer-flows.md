# Trainer flows

Every trainer is one screen with one job. The person using it is holding a cube in both hands, so the screen is read at a glance, the next action is always one key or one tap, and nothing that matters mid-attempt sits behind a disclosure.

## Rules every trainer follows

1. **The cube in the hands is a remote control.** The position is on the screen at once, and every turn of the real cube moves the cube on the screen. What the real cube looks like never matters: no setup turns, no scramble to make, no reset, no check. Only real solves (Solve, and the last block of a coach session) use the real cube's own position.
2. **Nothing starts on its own.** The clock reads 0.00 and starts on the first turn (or Space without a cube). The time spent looking is measured from the moment the position is shown and never runs as a clock.
3. **Training is one page.** Train opens on a case. Everything else is behind "More".

## The cube as a remote

With a cube connected nobody has to put it down. Code: `src/device/cubeRemote.ts`, `src/device/screenCube.ts`, `src/components/train/remote/`. These turns mean the same thing everywhere:

| Turn | Means |
|---|---|
| Any turn | Moves the cube on the screen. Turning back undoes it |
| One side four times the same way | Next one. The case counts as missed only when more than that was turned |
| One side four times back (Train) | The same case again, or the one before when nothing was turned yet |
| Any side, after a short stillness | On a verdict: go on |
| One side eight times the same way | Drop a real solve and get a new scramble. Eight, because the top layer does get spun while looking |
| The sides a piece sits on | "It is there" (piece and pair tracking) |
| The side with that centre colour | That colour (hidden colours) |
| The side shown next to an answer | That answer (name the case, edge orientation) |

Turns that follow the last one within 400 ms still belong to what was just finished, so aligning the top layer never touches the next case.

Turns are read in the solver's own hold, except hidden colours, which goes by centre colour. Pacing starts with the first turn and ends four seconds after the last. Picking what to practise (set, cases, targets, goal) is still done on screen, once, and remembered. So are ticking the checklist and marking +2 or DNF. The letter version of Memo is typed; "Solve it blind" is the version on the cube.

## Shared shape

Every trainer follows the same loop so learning one teaches all of them:

1. **Setup**: the few choices that change what gets drilled (set, goal, colour). Remembered between visits. Never more than one row of choices visible before the first attempt.
2. **Prompt**: the position, shown on the 3D cube wherever the trainer is about a cube position. Text-only prompts are a defect.
3. **Answer**: on the smart cube when one is connected and the trainer can verify by state; otherwise by tapping one of the shown choices. Typing free text is only for things that are genuinely free text (a memo, a cross plan written as moves).
4. **Verdict**: correct or wrong in one word, then the evidence: the right answer replayed on the cube, the time split (recognition / execution) where the trainer times it.
5. **Next**: Space or Enter starts the next attempt. The trainer never makes you go back to the setup to continue.
6. **Session strip**: attempts, accuracy and the last few times stay visible in a narrow strip. Detailed history lives in Stats.

Keyboard: Space or Enter = primary action (start, submit, next). Number keys 1 to 9 pick a choice. Escape = back to the Train hub.

## Coach

`#/coach` holds the daily session. The app opens on it until a cube has been used on the device, and on Solve after that. It decides what to practise, so the solver decides nothing. Code: `src/coaching/`, `src/components/coach/`.

1. **Home** shows today's session and one button, "Connect and start". With a cube already connected the first turn starts it. A session left unfinished today is offered first.
2. **Session** (`#/coach/session`) runs from turns alone on the cube on the screen: "go", verdict, next. No key, no tap, no clock during drills. Four turns of one side skip a rep.
   - *Habit reps*: a mixed cube on the screen, then the cross, or the cross and one to four pairs. Clean means no stop, judged against the pace being turned.
   - *Case reps*: the case is there at once. The first two reps show the case and the solver's own algorithm, later ones do not.
   - A case is drilled for what is wrong with it: in one piece, quicker than the solver's own usual (`form.ts`, never beyond 1.15 times their best algorithm), or the short way for a pair that has a known short answer.
   - From the third rep the solution is hidden and shows itself after five still seconds. A turn of the top layer right after a case belongs to that case, not to the next one.
   - *Spot it and go*: the cases that take longest to recognise, one each, without a name. Only the start counts: in time, and without turning the top layer to check.
   - *Real solves*: the normal capture path on the real cube, one rule to follow, one verdict each. The only part that needs a scramble turned.
3. **Verdict** is one sentence on what happened and one on what to do next, plus a line that is whole when the turning never stopped and breaks where it did. Times are never the message.
4. **End** says what moved, what still breaks, and what comes next time.
5. **Solve** has its own coach, see below.

### Coach on Solve

Code: `src/coaching/round.ts` (what cost most), `src/coaching/useRound.ts` (what to say now), `src/components/solve/RoundCoach.tsx`. In sight under the time at 375 x 728 without scrolling.

1. **Before the first solve**: the one thing from the last solves, and what to do about it.
2. **During inspection**: only what to do, large.
3. **After each solve**: whether that one thing showed. What cost most elsewhere is the second sentence. Five marks fill up.
4. **After five**: what cost most in these five, with a button for a drill of exactly that. One side turned four times starts it too. Nothing interrupts: the next scramble is already there.
5. **After the drill** any turn leads back, and the next five say whether it showed less often.

Seven things are told apart: the plan of the cross, the way into the first pair, waits between pairs, stops inside a pair, the look before the last layer, an algorithm that breaks, and pairs with too many turns. Each is measured against the solver's own better solves (the best quarter of the last thousand). What shows in more than one of the five comes before a single accident. Checked on the November export: 218 fives had five of the seven as their top finding (long pairs 104, cross 57, stops inside a pair 45, a broken algorithm 8, waits between pairs 4), and solves with any of the seven were 0.7 to 2.0 s slower than solves without it.

The road to sub-10 (`road.ts`) reads the last hundred solves as pauses, turns and turning speed, and compares them with the next step on the way. What costs most time there decides the first case of the session and, for turns, the habit. The steps are arithmetic on the solver's own analysis (`docs/coaching/acubemy-1000-2026-11-20.md`, section 3), not a forecast.

Home replays the solver's own latest solve that shows today's habit going wrong (`demo.ts`), at the speed it was turned. With a cube connected the live cube is there instead.

Progress rules: a habit step is passed with 8 clean of the last 10. A case comes back after 1, 3, 7, 14 and 30 days and closes after it holds three times in a row on three separate days. Cases are ranked by the time they cost over the solver's last 1000 solves, compared with the solver's own pace, so long cases are not blamed for being long.

Rule 1 above still holds: the solve timer never starts on its own.


### Kinds of solves

Above the scramble stands one switch: Normal, Slow, One-handed. It takes one tap and holds while solves keep coming; 45 minutes after the last one it is Normal again. Each kind has its own list and averages. Slow and one-handed solves get no tip, because the coach's limits come from normal ones. A coached session is always normal.

When two solves in a row look one-handed, the place of the tip asks: keep them apart, or no. It names the whole unbroken run, because nobody answers with both hands on the cube. One tap moves them and sets the switch, unless the answer comes hours later. When both hands are back on the cube, it asks to go back. On Stats the same question comes once for solves of the past. A no counts for these solves on every page and every device (`solve.kind.no`), and it is quiet for the rest of the sitting. A forgotten Slow is not asked about, because slow solves can mostly not be told from normal ones. In the breakdown of a solve its kind can be changed by hand.

## Train (`#/train`)

One case, big, on black, as clean as Cubedex and f2l-trainer (`docs/research/trainer-remote-2026-12-28.md`). Code: `src/components/train/remote/`.

1. **Open it**: a case of the last set is on the screen. The first turn starts the clock.
2. **Turn**: the cube on the screen follows, wide turns, slices and rotations included, because turns are compared with the algorithm by position. Any algorithm counts that does what the set is there for (`goalFor`).
3. **Solved**: the time in green, and the next case is there at once. Under the time stands "Last" with the picture and name of the case just done and the times before.
4. **Ways to practise**, one tap, remembered:
   - *Learn*: the algorithm is under the cube, the next turn is marked, and up to five turns back are shown after a wrong one.
   - *Drill*: neither name nor algorithm. "Show algorithm" shows it for this one case.
   - *Name it*: the front and right stickers of the last layer and four names. Not for pairs, which have none.
   - *Time attack*: every picked case once, against one clock that runs from the first turn to the last case. Four turns of one side skip a case, which counts as missed. At the end all cases stand there, the longest first, and a turn starts the next one. Looking at the results in the middle does not end it, choosing other cases does.
5. **Pick**: the button at the top opens the cases of a set as pictures. Tapping some picks only those. Group, learned or not, and order are behind "Filter". Nothing picked means all of them.
6. **Results** are saved with every case and shown for the set: beside the cube on a wide screen, behind "Results" on a narrow one. How many were solved, the time and the averages of 5, 12 and 50 with the best of each, finished time attacks, the latest cases (tap a time twice to delete it), and the slowest cases, which can be practised with one tap. Averages count solved cases only. After a restart the last result is still under the clock. A time better than any before for that case says "Your best". Code: `savedResults.ts`, `Results.tsx`.
7. **Gyroscope**: the cube on the screen leans with the hands (`pose.ts`, `useLean.ts`). Every case comes upright, whatever way the cube is held at that moment; turning the cube round while looking turns the one on the screen. Tapping it sets it straight, and "Leans with your hands" under Filter switches it off. The same in the coach session and in Target times.
8. **How the cube is held** is read from the gyroscope once one case has shown it, and the middle of the hands follows the solver a little with every case. Without a gyroscope it is worked out from the turns: until one case has shown it, a case counts from any side. After that the right algorithm from the wrong side stays unsolved, as it would on a real cube; the second time from the same side the app takes it as the new hold. A lean that could be two holds counts for both. Thirty seconds of rest forget the hold.
9. Without a cube the clock is tapped, or Space; arrows for next and again, H for the algorithm.

On a phone the bar with settings, battery and "Reset cube" is gone while a case is on the screen.

### More (`#/train/more`)

| Trainer | id | Group |
|---|---|---|
| Your plan | `plan` | With the cube |
| Cross to pairs | `cross-goal` | With the cube |
| Plan the cross | `cross-plan` | With the cube |
| Free pair | `free-pair` | With the cube |
| Target times | `time-attack` | With the cube |
| Turn pacer | `pacer` | With the cube |
| Pair tracking, Piece tracking | `pair-tracking`, `piece-tracking` | Looking and memory |
| Edge orientation, Hidden colours | `edge-orientation`, `hidden-colours` | Looking and memory |
| Solve checklist | `checklist` | Looking and memory |
| Memo | `blindfold` | Looking and memory |
| Edit cases and their history | `case-list` | Your cases |

`cases` and `f2l-cube` still work as addresses and open Train: `f2l-cube` on F2L, `cases/OLL` on that set.

### What went where (2026-12-28)

| Was on the Train tab | Now |
|---|---|
| Thirteen trainers in a list with a text each, links from one to the next | The list behind More, names only |
| Learn, Drill | The same names on Train |
| Recognise | Train, "Name it" |
| Review, managing cases, average, best and tries of a case | Results on Train; the whole table and editing under More, "Edit cases and their history" |
| F2L on the cube | Train with the set F2L. Its order and "failed first" are behind Filter, for every set |
| "From your solves: start here" | Stats, where the same findings already stood |
| Your plan | More |
| Settings, light or dark, Install, battery, Reset cube | On every other page. Not while a case is on the screen, on a phone and on wider screens |
| Search and the shape filter for cases | Time attack, when choosing cases |

Gone: hints one move at a time, the count of wrong turns in an F2L case, and all setup turns.

## Plan (`#/train/plan`)

The plan is not a trainer. It is the owner's drill list (`src/coaching/plan.ts`, built from the solve analysis in `docs/coaching/`), grouped by weakness. Each drill says what is wrong, what to do and when a rep counts, and has one button that opens its trainer already configured:

- Cases of any set: the set is written to Train's remembered choice and the case list is handed over for one visit (`src/coaching/handoff.ts`). Naming drills open it on "Name it".
- Time attack: the queue is replaced with the drill's cases; saved targets are kept.
- Cross to pairs: the goal is handed over for one visit.

Progress is never typed in. The page counts today's attempts for the drill's trainer family and cases from the attempts store (`recordedAt`, stamped when an attempt is saved) and marks each case solved clean today.

## Per trainer

### Cross to pairs (`cross-goal`)
- Setup: goal (Cross, Cross + 1, + 2, + 3, Full F2L) and cross colour (Any or one colour).
- Prompt: a real random-state scramble, already on the cube on the screen.
- Answer: inspect, then solve on the cube until the goal is reached. The clock starts on the first turn and stops the moment the goal state is reached.
- Verdict: time, turns, and the shortest cross from that scramble for comparison.
- Next: the next scramble appears immediately.

### Plan the cross (`cross-plan`)
- With a smart cube: the scrambled cube is on the screen. Inspection is yours: look, plan, then turn the whole cross on the cube without stopping. The clock starts on the first turn and stops when the cross is solved. Verdict: your cross turns against the shortest, the pause count while turning (a planned cross has none), inspection time used, and the shortest cross played on the cube.
- Without a cube: the scrambled cube on screen; type the plan or tap it on the move pad. Verdict: solved or not, your move count against the optimal, the optimal cross played.

### Free pair (`free-pair`)
- Setup: normal or 2gen.
- Prompt: the position on the 3D cube, always visible, with the case name.
- Answer: tap one of the finish options (1 to 9 on the keyboard).
- Verdict: free or not, and when wrong, the finish that works played on the cube.

### Edit cases (`case-list`)
- Per case: tries, success and times. Mark a whole group as new, learning or learned. Add a case.

### Target times (`time-attack`)
- Setup: the selected cases and a target per case.
- Answer: run through the queue on the cube on the screen; each case is done or given up.
- Verdict: targets met, and the misses listed for the next run.

### Hidden colours
- Prompt: a corner drawn with two of its stickers placed where they sit on a real cube, and the third shown as unknown. There are no moves to follow, so there is no pace and no hide step.
- Answer: turn the side of that colour, tap it, or press 1 to 6.
- Verdict: right or wrong, with the hidden sticker filled in.

### Pair tracking, Piece tracking, Edge orientation
- With a cube: find the lit spot on your own cube in any state, then turn the moves shown one at a time. Without one: the moves play on screen at a set pace, then the cube is hidden.
- Answer: turn the sides it sits on (R for oriented, F for flipped), or tap the location. No typing.
- Verdict: right or wrong, then the moves replay with the piece followed.

### Turn pacer (`pacer`)
- Metronome at a chosen turns per second; the beat is always visible and is audible only when sound is switched on. With the smart cube connected it reports the actual rate and the share of turns on the beat.

### Solve checklist (`checklist`)
- Pre-solve and post-solve notes per solve, with the scramble to solve. The scrambled cube is on the screen; once it is solved, any turn brings the next.

### Memo (`blindfold`)
- With a cube, "Solve it blind": memorise the cube on the screen, seen from both sides (clock running), eyes closed, solve with the one in your hands. The first turn ends the memo time and the cube says when it is solved.
- "Type the memo", and the only version without a cube:
- Prompt: the scramble and the cube.
- Answer: edge memo and corner memo as letter pairs, parity, flips and twists.
- Verdict: each part right or wrong with the correct memo.
