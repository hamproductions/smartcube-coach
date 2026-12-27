# Trainers with the cube as a remote control

Three reference trainers were used on 2026-12-28 at 390x844 and 1440x900 with a simulated Bluetooth cube (`scripts/fake-bluetooth-cube.js`). Where a site could not be used to the end with it, its source was read instead, and that is said.

## What happens there

| | cubedex.app | f2l-trainer.top | solved.no |
|---|---|---|---|
| How it was checked | Two PLL cases turned to the end, the rest read in `src/hooks/useTrainingState.ts` (MIT) | Classic mode with a wrong turn, Drill mode read in `TrainDrill.svelte` | PLL trainer and Time Attack by keyboard. Its smart cube panel was opened, the simulated cube did not get connected |
| From set to first case | Cases, set, pictures already switched on, Practice | Tap pictures, Start Training | Set, Start |
| Where the case comes from | On the screen. The real cube can be in any state | The same | A scramble for the real cube, picture hidden until tapped |
| What a turn does | Moves the cube on the screen and starts the clock | The same. In Drill, turns of the top count as looking | Not seen |
| Solved | Time in green, the next case is there at once | Tick for a set time (1 s), then the next | The next at once |
| Wrong turn | Shows the turn that undoes it | Shows the turns that undo it | Not seen |
| Skip, again | Arrows beside the cube | Buttons: give up, skip, redo | Buttons |
| Turns for skip or again | None | None | None seen |
| Another way to hold it | "Reset Orient." button | "Hold Green Front, White Up" | "Reset Gyro" button |
| On the page | Cube, clock, algorithm, options closed | Cube, algorithm, learning state | Clock, picture, times |

solved.no asks for a scramble on the real cube in this trainer, so the order to leave the real cube alone follows Cubedex and f2l-trainer.

## Where our Train tab asked for more than turning

| Place | What it asked |
|---|---|
| Train | A title block, a plan, thirteen trainers with a text each. No case |
| Algorithm cases | Three boxes and fifteen sets before a start button, then "Set it up from where your cube is", "It is set up", "Re-read my cube", "Restart setup" before every case |
| F2L on the cube | "Set up the case 3/8" before every case, "My cube is solved" when the tracking was off |
| Time attack | The same setup turns before every case |
| Cross to pairs, Plan the cross, Free pair on the cube | The scramble turned on the real cube |
| Memo, "Solve it blind" | "Scramble your cube to memo from it" |
| Coach session | "Mix the cube", "Set it up" |

## What we do differently, and why

- **Next and again by turns.** No reference has it. One side four times clockwise is next, four times back is again. Four equal turns leave the case as it was, and "one side four times" already meant skip in this app.
- **How it is held is read, not asked for.** The references ask for one hold or have a reset button. Here a case also counts when it was solved from another side, until one case has shown how the cube is held; after that the gyroscope says how it is turned.

## The gyroscope, checked on real solves

30 real solves of a GAN i4 with gyroscope data, 2,191 turns after the cross. Naming each turn by where that side points in the hands gives readable sequences only with `conj(home) * sensor`, the order `src/domain/gyro.ts` already used on Solve: R 755, U 927, L 191, F 175, B 104, D 39. The two other orders give broken triggers.

A hold cannot be read over a whole solve: the scramble is held at another angle than the solve, and hands lean the cube up to 66 degrees from one case to the next. From the first turn of OLL to the first turn of PLL the side on top was right in 29 of 30, once turning the cube over costs more than leaning it. That is why Train finds the middle anew at the first turn of every case, and why holds that a lean cannot tell apart all count.
