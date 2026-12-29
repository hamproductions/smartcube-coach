# Trainer flows

Every trainer is one screen with one job. The person using it is holding a cube in both hands, so the screen is read at a glance, the next action is always one key or one tap, and nothing that matters mid-attempt sits behind a disclosure.

## Rules every trainer follows

1. **The cube in the hands is a remote control.** The position is on the screen at once, and every turn of the real cube moves the cube on the screen. What the real cube looks like never matters: no setup turns, no scramble to make, no reset, no check. Only real solves (Solve, and the last block of a coach session) use the real cube's own position.
2. **Nothing starts on its own.** The clock reads 0.00 and starts on the first turn (or Space without a cube). The time spent looking is measured from the moment the position is shown and never runs as a clock.
3. **Training is one page.** Train opens on a case. Everything else is behind the line under the time.
4. **While the hands are busy the app steps aside** (`src/app/stepAside.ts`). The bar and the extras leave at the first turn of a scramble or a case, and come back after ten seconds of rest or at a touch. Their place stays empty, so nothing moves.

## The cube as a remote

With a cube connected nobody has to put it down. Code: `src/device/cubeRemote.ts`, `src/device/screenCube.ts`, `src/components/train/remote/`. These turns mean the same thing everywhere:

| Turn | Means |
|---|---|
| Any turn | Moves the cube on the screen. Turning back undoes it |
| One side four times the same way | Next one. The case counts as missed only when more than that was turned |
| One side four times back (Train) | The same case again, or the one before when nothing was turned yet |
| Any side, after a short stillness | On a verdict: go on |
| D four times, or the side at the bottom in the solver's hold (Solve, Coach, Stats) | "My cube is solved" (`solvedGesture.ts`). Eight times once a scramble is under way, never during a solve |
| One side eight times the same way | Cancel a real solve or its inspection, like the Cancel key and Escape. Eight, because the top layer does get spun while looking: up to six times in 3,984 recorded solves |
| The sides a piece sits on | "It is there" (piece and pair tracking) |
| The side with that centre colour | That colour (hidden colours) |
| The side shown next to an answer | That answer (name the case, edge orientation) |

Turns that follow the last one within 400 ms still belong to what was just finished, so aligning the top layer never touches the next case.

Turns are read in the solver's own hold, except hidden colours, which goes by centre colour. Pacing starts with the first turn and ends four seconds after the last. Picking what to practise (set, cases, targets, goal) is still done on screen, once, and remembered. So are ticking the checklist and marking +2 or DNF. The letter version of Memo is typed; "Solve it blind" is the version on the cube.

A try with a gap in the connection does not count and comes again (`src/components/train/remote/useGap.ts`). Where the same one would be known by then (a finished cross before its pair, a blind solve, a free pair) another one comes. A miss that no turn brought about is taken back when the connection turns out to have been lost, for up to 20 seconds, unless a turn was heard since or the cube was let go on purpose.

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

1. **Home** is one screen: what to work on, the rule for it, the solver's own solve that shows it going wrong, and one button, "Connect and start". The line at the foot opens the rest: the parts of today, the long session, the week, the cases in work and those that cost most, the two habits, the road to sub-10, what the drills did, one drill on its own. With a cube already connected the first turn starts it. A session left unfinished today is offered first.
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

In a sitting it is about half a minute from the end of one solve to the start of the next, scrambling included. So the coach says **one sentence**, and everything else waits. It opens with a tap on the sentence, or by itself after a minute without a turn, because most breaks are shorter.

1. **Before the first solve**: what to do, from the last solves.
2. **During inspection**: the same, large.
3. **After each solve**: whether that one thing showed. Five marks fill up. Waiting behind it: what to do about it, the case that cost most in this solve with its picture ("15 turns, 9 do it"), and the button to train it.
4. **After five**: what cost most in these five. Waiting behind it: the button for a drill of exactly that. The right side turned four times starts it too. Nothing interrupts: the next scramble is already there.
5. **After the drill** any turn leads back, and the next five say whether it showed less often. That is then the sentence.

From opening the app to the first solve, and from one solve to the next, nothing has to be touched. While the app looks for a cube it knows, it says "Turn a side to wake it up" and has no Connect button.

Seven things are told apart: the plan of the cross, the way into the first pair, waits between pairs, stops inside a pair, the look before the last layer, an algorithm that breaks, and pairs with too many turns. Each is measured against the solver's own better solves (the best quarter of the last thousand). What shows in more than one of the five comes before a single accident. Checked on the November export: 218 fives had five of the seven as their top finding (long pairs 104, cross 57, stops inside a pair 45, a broken algorithm 8, waits between pairs 4), and solves with any of the seven were 0.7 to 2.0 s slower than solves without it.

A stuck pair begun while an easy one was open is noted with every solve (`passedEasy`, analysis 9). It is above all a reason: when long pairs cost most and it happened in at least two of those solves and a third of them, or in the one solve looked at, the coach says so and leads to "Easy pairs first" on Train instead of its own repetitions. The drill counts as done with the first cube tried there, and from then on the coach watches the order of pairs. The solve's own page names the open pair by its colours.

The right side four times starts the drill. The page listens for it, because the coach steps aside with the first turn.

The road to sub-10 (`road.ts`) reads the last hundred solves as pauses, turns and turning speed, and compares them with the next step on the way. What costs most time there decides the first case of the session and, for turns, the habit. The steps are arithmetic on the solver's own analysis (`docs/coaching/acubemy-1000-2026-11-20.md`, section 3), not a forecast.

Home replays the solver's own latest solve that shows today's habit going wrong (`demo.ts`), at the speed it was turned. With a cube connected the live cube is there instead.

Progress rules: a habit step is passed with 8 clean of the last 10. A case comes back after 1, 3, 7, 14 and 30 days and closes after it holds three times in a row on three separate days. Cases are ranked by the time they cost over the solver's last 1000 solves, compared with the solver's own pace, so long cases are not blamed for being long.

Rule 1 above still holds: the solve timer never starts on its own.


### Kinds of solves

"Next solves" under the results has one switch: Normal, Slow, One-handed. It holds while solves keep coming; 45 minutes after the last one it is Normal again. Each kind has its own list and averages. Slow and one-handed solves get no tip, because the coach's limits come from normal ones. A coached session is always normal.

When two solves in a row look one-handed, the place of the tip asks in the next break: keep them apart, or no. It names the whole unbroken run, because nobody answers with both hands on the cube. One tap moves them and sets the switch, unless the answer comes hours later. When both hands are back on the cube, it asks to go back. On Stats the same question comes once for solves of the past. A no counts for these solves on every page and every device (`solve.kind.no`), and it is quiet for the rest of the sitting. A forgotten Slow is not asked about, because slow solves can mostly not be told from normal ones. In the breakdown of a solve its kind can be changed by hand.

## Solve (`#/solve`)

Code: `src/components/solve/`. What it left out and why: `docs/research/quiet-pages-2026-12-28.md`.

The cube is on the screen in every moment and never moves or changes its size: every part of the page has its own place, empty when it has nothing to say (`places` in `SolveCockpit.tsx`). Without a connected cube it shows what the scramble makes. Sideways it stands beside the rest.

1. **At rest**: the next scramble, the last time, its split, and the one thing the coach says. One line at the bottom: the kind of solves with the average of five, inspection on or off, and a new scramble. A tap on the split opens the whole solve over the page.
2. **Scrambling**: the scramble, the last time and the cube. The time is closed with the x or a swipe.
3. **Scrambled**: black. 0.00 and what to keep in mind. With inspection on, the seconds left from 15, "8 seconds" and "12 seconds" in words and colour. +2 and DNF count only when switched on, and so does a tone (`useInspectionClock.ts`, `src/storage/inspection.ts`).
4. **Solving**: the time and Cancel.
5. **Cancelled**: from the inspection on, by the key, Escape, or one side eight times. Nothing is saved. The next scramble starts from where the cube is. Whether the solver follows it or solves the cube first is open, so no turn is called wrong until three turns of it were followed; after a short stillness the scramble goes on from the new position (`cancelSolve`, `isAfterCancel`). By hand a cancelled inspection keeps its scramble.
6. **Results** open from the line: quick choices, averages, trend, list, "Next solves" (the kind and the inspection switches), what to work on, all stats.

### When contact is lost

The app lets go of a cube nobody turned for five minutes, and in the phone app as soon as it is put away; never during a solve, a scramble or a case that has begun (`restingCube.ts`). The screen may sleep then too. The first turn of a sleeping cube brings it back within seconds, and so does a touch or opening the app. A cube that is not asleep yet is looked for after 15, 30 and then every 60 seconds, because it would answer without having been turned; a turn in such a pause is noticed at its end. In a browser this works as long as the page stays open; after closing it, the browser asks for the cube again.

A solve goes on after a gap of any length. Turns nobody heard are worked out from the cube's reports before and after it, and right turns of a scramble count the same way. A solve that began or ended in a gap of up to 15 seconds can only come out too long, and one line says by how much at most. One that ended in a longer gap is kept as DNF, one that began in it starts over. If more than three turns are missing, the time counts but the coach does not read that solve. Every connection, drop and rest is kept on the device (`connectionLog.ts`, last 300) with what was going on, so that drops can be counted.

## Train (`#/train`)

One case, big, on black, as clean as Cubedex and f2l-trainer (`docs/research/trainer-remote-2026-12-28.md`). Code: `src/components/train/remote/`.

1. **Open it**: a case is on the screen, from the eight that cost most in the solver's own solves (`src/coaching/costs.ts`, `useYours.ts`), or from the set that was chosen last. A case costs what the solver looks longer than usual, plus what turning takes over the algorithm the app shows, at the solver's own pace. The four slots of a pair count together. With fewer than eight solves that carry cases it opens on a set. The first turn starts the clock.
2. **Turn**: the cube on the screen follows, wide turns, slices and rotations included, because turns are compared with the algorithm by position. Any algorithm counts that does what the set is there for (`goalFor`).
3. **Solved**: the time in green, and the next case is there at once. The time stays until the next turn, or until it is closed.
4. **Ways to practise**, behind the line under the time ("PLL, Drill"), remembered:
   - *Learn*: the algorithm is above the cube, the next turn is marked, and up to five turns back are shown after a wrong one.
   - *Drill*: neither name nor algorithm. A tap on the case shows the algorithm for this one.
   - *Name it*: the front and right stickers of the last layer and four names. Not for pairs, which have none.
   - *Time attack*: every picked case once, against one clock that runs from the first turn to the last case. Four turns of one side skip a case, which counts as missed. At the end all cases stand there, the longest first, and a turn starts the next one. Looking at the results in the middle does not end it, choosing other cases does.
5. **Pick**: "Choose cases" behind the same line opens the cases of a set as pictures. "Costs you most" is the first set, and there each picture says how much is looking and how much is turning. Tapping some picks only those. Group, learned or not, and order are behind "Filter". Nothing picked means all of them.
6. **Results** are saved with every case and shown behind the same line. How many were solved, the time and the averages of 5, 12 and 50 with the best of each, finished time attacks, the latest cases (tap a time twice to delete it), and the slowest cases, which can be practised with one tap. Today, this week, missed and slowest are one tap; dates, an exact time, the order and other sets are behind "More". A tap on a picture shows only that case. The averages count what is shown, and a line says what that is (`src/domain/resultFilter.ts`, `FilterBar.tsx`, the same on Solve). Averages count solved cases only. After a restart the last result is still under the clock. A time better than any before for that case says "Your best". Code: `savedResults.ts`, `Results.tsx`.
7. **Gyroscope**: the cube on the screen leans with the hands (`pose.ts`, `useLean.ts`). Every case comes upright, whatever way the cube is held at that moment; turning the cube round while looking turns the one on the screen. Tapping it sets it straight, and "Leans with your hands" under Filter switches it off. The same in the coach session and in Target times.
8. **How the cube is held** is read from the gyroscope once one case has shown it, and the middle of the hands follows the solver a little with every case. Without a gyroscope it is worked out from the turns: until one case has shown it, a case counts from any side. After that the right algorithm from the wrong side stays unsolved, as it would on a real cube; the second time from the same side the app takes it as the new hold. A lean that could be two holds counts for both. Thirty seconds of rest forget the hold.
9. Without a cube the clock is tapped, or Space; arrows for next and again, a swipe over the case for the same, H for the algorithm.

The address `#/train/more` holds the other trainers.

### More (`#/train/more`)

| Trainer | id | Group |
|---|---|---|
| Your plan | `plan` | With the cube |
| Cross to pairs | `cross-goal` | With the cube |
| Cross in one go | `cross-plan` | Train itself, behind the line |
| Easy pairs first | `pairs` | Train itself, behind the line |
| Pairs held still | `held-still` | Train itself, behind the line |
| Write down a cross | `cross-write` | Looking and memory |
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
| Learn, Drill | The same names on Train, and "Covered" since the pairs round |
| Recognise | Train, "Name it" |
| Review, managing cases, average, best and tries of a case | Results on Train; the whole table and editing under More, "Edit cases and their history" |
| F2L on the cube | Train with the set F2L. Its order and "failed first" are behind Filter, for every set |
| "From your solves: start here" | Stats, where the same findings already stood |
| Your plan | More |
| Settings, light or dark, Install, battery, Reset cube | The menu, the last key of the bar |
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

### Covered (a way on Train, for any set)
- Prompt: the case, its top turned at random. The time of the case before stays in sight while looking.
- Answer: the first turn covers the case. The clock counts from the moment the case was there; a look of more than ten seconds was a break and is left out.
- Done: the next case at once, and under the time how much of it was the look.
- The plan ran out: after 2.5 s without a turn the case shows again with its algorithm and the place in it. It counts as missed, and can be finished or taken again with four turns back. A single turn is taken back instead.
- Address: `#/train/f2l-cube/covered`. The coach offers it as the other exercise for waits between pairs and stops inside one.

### Easy pairs first (`pairs`, on Train under "Pairs")
- Prompt: a mixed cube with its cross done and four pairs to go, at least one easy and one stuck. Easy: corner and edge both on top. Stuck: one of them sits in a slot.
- Answer: solve the four pairs, in sight all the time. The clock starts with the first turn. Every way to hold the cube is followed to the end; the one with the most pairs in is taken, and after a finished cube it stays.
- Judged at the end, never in between: whether a stuck pair was begun while an easy one was open, and how much time passed before the first side of each pair.
- When one was passed by, a tap on the cube, or one side four times back while the next cube is untouched, shows that moment with the two pieces of the easy pair lit; the next tap the next moment, and then the cube in hand again. Any turn goes on with the cube in hand.
- Any side four times: next. Four times back: the same cube again. A cube that was left counts as missed once two turns were made.

### Pairs held still (`held-still`, on Train under "Pairs")

How it is measured: `src/domain/turnedRound.ts`.

- One pair on the screen, the last layer grey, in the slot where the solver turns the whole cube round for it. First the solver's own dearest ones.
- Solved with the cube held still: green, and the next one. Turned round: the time stays white, one sentence says so, and the same pair is there again with a way above it.
- Five stickers above the cube show the round. The ones that did not go well come first in the next.
- Any side four times: next. Four times back: again. A tap on the cube shows a way; then the pair is not counted.
- Needs a gyroscope. Without one the page says so and names the other way to practise pairs.
- When the connection is gone in the middle of a pair, the pair does not count and starts over. Nobody knows what was turned meanwhile.

### Cross in one go (`cross-plan`, on Train under "Cross")
- Prompt: a mixed cube on the screen whose cross takes a known number of turns. With a gyroscope it follows the hands, without one it is dragged, or turned with the keys, to see its back.
- Answer: plan the whole cross, then turn it. The first turn starts the clock and covers the cube, only the centres stay. How the cube is held does not matter.
- Done: the next cross is there at once. The time stays, green when there was no stop of half a second, with one line under it.
- The plan ran out: after 2.5 s without a turn the cube shows its bottom edges and the line says how many are in. It can be finished without counting. A single turn is taken back instead.
- Any side four times: next. Four times back: the same cross again, or the one before while this one is untouched, so its shortest way can still be looked up. A tap on the cube starts it over with the shortest way beside it, and so do four turns back on a cross that was shown again. A cross whose answer was seen, or that was solved before, does not count any more.
- **And first pair** (behind the line, `#/train/cross-plan/pair`): the cube is covered until the cross is in, then everything shows and the clock runs on until a pair is in. What counts is the standing between the last turn of the cross and the first turn of a side; turning the top or the bottom is still looking. Standing still for ten seconds leaves the pair, and the cross counts by itself. These crosses have a length of their own, which grows only when the pair followed without a stop.
- How long: starts at four turns, one more after three in one go in a row, one less after two that ran out of plan. Or a number picked behind the line; those crosses change nothing about the length that comes by itself.
- Behind the line: Cases, Cross or Pairs, turns, results with the filters of the other lists, how it is used with the cube. Train opens with whichever was practised last.
- The coach's own repetitions of a cross without a stop are covered in the same way.

### Write down a cross (`cross-write`)
- The scrambled cube on screen; type the plan or tap it on the move pad. Verdict: solved or not, your move count against the optimal, the optimal cross played.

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
- The list goes from solve to solve with its ticks taken off. What is deleted or renamed stays so; earlier solves keep the list they had.

### Memo (`blindfold`)
- With a cube, "Solve it blind": memorise the cube on the screen, seen from both sides (clock running), eyes closed, solve with the one in your hands. The first turn ends the memo time and the cube says when it is solved.
- "Type the memo", and the only version without a cube:
- Prompt: the scramble and the cube.
- Answer: edge memo and corner memo as letter pairs, parity, flips and twists.
- Verdict: each part right or wrong with a correct memo. The typed letters are played as swaps, so every memo that brings all pieces home is right, wherever a new cycle is started.
