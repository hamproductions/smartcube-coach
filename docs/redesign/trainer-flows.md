# Trainer flows

Every trainer is one screen with one job. The person using it is holding a cube in both hands, so the screen is read at a glance, the next action is always one key or one tap, and nothing that matters mid-attempt sits behind a disclosure.

## Rules every trainer follows

1. **Nothing starts on its own.** After a scramble or setup is in place the clock reads 0.00 and waits. It starts on the first turn of the cube (or Space without a cube). Recognition time is still measured from the moment the position is ready, and reported in the verdict, never as a running clock.
2. **A connected smart cube is always used.** Setups are routed from wherever the cube is now, never "turn this onto a solved cube". Answers that can be checked by state are turned on the cube. Tapping and typing are the fallback when no cube is connected.
3. **Training is one place.** Every trainer page shows the trainer list grouped by stage beside it, so moving between trainers never goes back through the hub. Solve results and coaching link straight into the trainer for that step.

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

`#/coach` is where the app opens. It decides what to practise, so the solver decides nothing. Code: `src/coaching/`, `src/components/coach/`.

1. **Home** shows today's session and one button, "Connect and start". With a cube already connected the first turn starts it. A session left unfinished today is offered first.
2. **Session** (`#/coach/session`) runs from turns alone: setup turns, "go", verdict, next. No key, no tap, no clock during drills. Four turns of one side skip a rep.
   - *Habit reps*: twelve mixing turns from wherever the cube is, then the cross, or the cross and one to four pairs. Clean means no stop, judged against the pace being turned.
   - *Case reps*: the case is set up from the position the last rep ended in, so setups stay short. The first two reps show the case and the solver's own algorithm, later ones do not.
   - *Real solves*: the normal capture path, one rule to follow, one verdict each.
3. **Verdict** is one sentence on what happened and one on what to do next, plus a line that is whole when the turning never stopped and breaks where it did. Times are never the message.
4. **End** says what moved, what still breaks, and what comes next time.
5. **After any solve** on Solve, the same verdict appears under the clock with a button that opens a five-rep drill for that one thing.

Progress rules: a habit step is passed with 8 clean of the last 10. A case comes back after 1, 3, 7, 14 and 30 days and closes after it holds three times in a row on three separate days. Cases are ranked by the time they cost over the solver's last 1000 solves, compared with the solver's own pace, so long cases are not blamed for being long.

Rule 1 above still holds: the solve timer never starts on its own.

## Hub

Train opens on a hub grouped by solve stage, because a cuber decides what to work on by stage ("my F2L is slow"), not by trainer mechanics. Each card is one trainer: name, one line on what you do, and whether it needs the smart cube. Stats links a weakness straight to the trainer that works on it.

| Stage | Trainer | id |
|---|---|---|
| Cross | Cross to pairs | `cross-goal` |
| Cross | Plan the cross | `cross-plan` |
| F2L | F2L on the cube | `f2l-cube` |
| F2L | Free pair | `free-pair` |
| Last layer | Algorithm cases | `cases` |
| Last layer | Time attack | `time-attack` |
| Look-ahead | Pair tracking | `pair-tracking` |
| Look-ahead | Piece tracking | `piece-tracking` |
| Look-ahead | Edge orientation | `edge-orientation` |
| Look-ahead | Hidden colours | `hidden-colours` |
| Turning | Turn pacer | `pacer` |
| Turning | Solve checklist | `checklist` |
| Blindfold | Memo | `blindfold` |

## Plan (`#/train/plan`)

The plan is not a trainer. It is the owner's drill list (`src/coaching/plan.ts`, built from the solve analysis in `docs/coaching/`), grouped by weakness. Each drill says what is wrong, what to do and when a rep counts, and has one button that opens its trainer already configured:

- Algorithm cases: set and mode are written to the trainer's remembered settings, the case list is handed over for one visit (`src/coaching/handoff.ts`) and the session starts at once.
- Time attack: the queue is replaced with the drill's cases; saved targets are kept.
- F2L on the cube: the case selection and "Slow first" are written to the trainer's remembered choices.
- Cross to pairs: the goal is handed over for one visit.

Progress is never typed in. The page counts today's attempts for the drill's trainer family and cases from the attempts store (`recordedAt`, stamped when an attempt is saved) and marks each case solved clean today.

## Per trainer

### Cross to pairs (`cross-goal`)
- Setup: goal (Cross, Cross + 1, + 2, + 3, Full F2L) and cross colour (Any or one colour).
- Prompt: a real random-state scramble, shown as text and tracked move by move on the cube from wherever the cube currently is. The scramble is generated, never "turn it however you like".
- Answer: inspect, then solve on the cube until the goal is reached. The clock starts on the first turn after the scramble verifies and stops the moment the goal state is reached.
- Verdict: time, turns, and the shortest cross from that scramble for comparison.
- Next: the next scramble appears immediately.

### Plan the cross (`cross-plan`)
- With a smart cube: turn the scramble (routed from where the cube is). Inspection is yours: look, plan, then turn the whole cross on the cube without stopping. The clock starts on the first turn and stops when the cross is solved. Verdict: your cross turns against the shortest, the pause count while turning (a planned cross has none), inspection time used, and the shortest cross played on the cube.
- Without a cube: the scrambled cube on screen; type the plan or tap it on the move pad. Verdict: solved or not, your move count against the optimal, the optimal cross played.

### F2L on the cube (`f2l-cube`)
- Setup: case selection from the F2L set, ordering (smart, random, slow first, failed first).
- Prompt: the setup moves to reach the case from wherever the cube is now, tracked live; then the case on screen.
- Answer: solve the pair on the cube; completion is detected from cube state.
- Verdict: recognition and execution time, with the reference algorithm. Hints come in steps if requested.

### Free pair (`free-pair`)
- Setup: normal or 2gen.
- Prompt: the position on the 3D cube, always visible, with the case name.
- Answer: tap one of the finish options (1 to 9 on the keyboard).
- Verdict: free or not, and when wrong, the finish that works played on the cube.

### Algorithm cases (`cases`)
- Setup: set (OLL, PLL, COLL, …), subset, learning state. Case grid to pick a custom selection.
- Prompt: the case on the cube or diagram.
- Answer: on the smart cube the setup is routed from the cube's current state and the case is verified by state; without a cube, Space when recognised, Space again when executed.
- Verdict: recognition and execution time, success, and the case's running average. Learn mode shows the algorithm up front; Review lists per-case stats.

### Time attack (`time-attack`)
- Setup: the selected cases and a target per case.
- Answer: run through the queue; each case is done or given up.
- Verdict: targets met, and the misses listed for the next run.

### Hidden colours
- Prompt: a corner drawn with two of its stickers placed where they sit on a real cube, and the third shown as unknown. There are no moves to follow, so there is no pace and no hide step.
- Answer: tap one of the six colours, or press 1 to 6.
- Verdict: right or wrong, with the hidden sticker filled in.

### Pair tracking, Piece tracking, Edge orientation
- Prompt: the start position on the cube with the target piece named; the moves play on the cube at a set pace, then the cube is hidden.
- Answer: tap the location (slot, edge position, oriented or flipped, colour). No typing.
- Verdict: right or wrong, then the moves replay with the piece followed.

### Turn pacer (`pacer`)
- Metronome at a chosen turns per second; the beat is always visible and is audible only when sound is switched on. With the smart cube connected it reports the actual rate and the share of turns on the beat.

### Solve checklist (`checklist`)
- Pre-solve and post-solve notes per solve, with the scramble to solve.

### Memo (`blindfold`)
- Prompt: the scramble and the cube.
- Answer: edge memo and corner memo as letter pairs, parity, flips and twists.
- Verdict: each part right or wrong with the correct memo.
