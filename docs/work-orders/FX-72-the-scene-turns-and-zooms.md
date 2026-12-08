# FX-72: the scene turns and zooms, and the figures in the room go with it

> **Status 2026-12-08:** written by the main session at 19:56, step 3 of the owner's picks of 2026-12-06 (`docs/PLAN.md`); read and rewritten at 20:04; a builder on `fx-72` from 20:05; round 1 stopped (57df373: checks 2 and 6 fail by small biases); round 2 written at 21:56, below.
> **2026-12-08:** for a builder. Page only. Page tests, one round and a look. A short report with its sheet:
> `docs/reports/FX-72.md`.

**Branch:** `fx-72`, from the commit this order is on.

## Why

The owner chose, as step 3 of their picks of 2026-12-06, that every effect on a surface follows the camera's shift, turn
and zoom (`docs/PLAN.md`, "The owner's picks of 2026-12-06"). Today the follow (`web/lib/follow.js`, FX-45, WB-52) finds
one shift of the whole picture a frame and sums it over the run, and the session hands the sum to every effect as
`info.moved = { x, y, speed }` (`web/lib/render.js`, lines 406 to 415). A phone held in the hand turns and moves nearer as
well as sliding. When it turns about the middle the shift found is about 0, so a figure of `apparitions` standing by a
door stays where it was on the screen while the door swings round it, and reads as stuck to the glass.

This order is the first half: the follow finds the turn and the zoom, the session hands them to the effects, and
`apparitions` uses them. `projections` takes them in a later order, and the surface patterns (`drifting`,
`symmetrical-texture-repetition`) and the other effects that read `info.moved` after that.

## What to build

Every new figure is guessed and says so beside it. A reader prototyped the refinement on 160 by 90 small pictures; their
figures are quoted below as "measured by the reader".

1. **A step is a turn, a zoom and a shift.**
   - `stepBetween(before, now)` returns `{ x, y, turn, zoom, cut }`: a point p of the scene in `before` is at
     `c + zoom * R(turn) * (p - c) + (x, y)` in `now`, with c the small picture's middle, ((w - 1) / 2, (h - 1) / 2), and
     the turn in radians, positive clockwise on the screen (y down).
   - The coarse search stays a search of shifts. The refinement of Lucas-Kanade solves for six unknowns in place of
     four: the shift, `a` and `b` of the map `[a -b; b a]` about c (turn = atan2(b, a), zoom = hypot(a, b)), the gain
     and the level, with today's weights and edges. It takes 12 steps (`REFINE` 12, from 4; the reader measured four
     too few for the room), and its early stop tests the change of `a` and `b` as well as of the shift.
   - Each step's answer, after the refinement, has its turn clamped to 0.05 radian either way and its zoom to 0.95 to
     1.05 (guessed). The follow is good to about 2 degrees a step: a faster turn is under-read or taken as a cut (the
     reader measured 2.62 degrees found for 3 on the room, and a cut on the moss). Say so in the file's comment.
   - `NONE`, a flat picture and a cut give turn 0 and zoom 1. `plus` wraps the turn as it does the shift, so that no
     answer is NaN and a zero is +0.
2. **The run's total is a turn, a zoom and a shift.**
   - `createFollow`'s total is the composition of every step since the run's first frame, as one map of the same kind
     about the frame's middle in pixels, (width / 2, height / 2). A step's shift is converted by the box as today; its
     turn and zoom are taken as they are, about the frame's middle (the half-box between the two middles is left;
     guessed).
   - `at` returns `{ x, y, turn, zoom }`, x and y the move of the frame's middle, as today. The first frame, a redraw
     before any frame (line 343) and a frame that is not the next give turn 0 and zoom 1 as well. `follow.step` is
     `{ x, y, turn, zoom, cut }`.
3. **The session hands them to the effects, and to nothing else.**
   - `effectInfo.moved` (line 415) becomes `{ x, y, turn, zoom, speed }`. `movedOf(info)` gives `{ x, y, turn, zoom }`,
     with 0 and 1 where they are missing, so an effect that reads only x and y is unchanged.
   - What the session returns (`moved` at lines 430 and 472, and `STILL`) stays `{ x, y, speed, cut }`. `apparitions`'
     `moved` getter stays `{ x, y }`.
   - Change `web/lib/render.js` only at lines 365 to 415 (the comment, the follow and `effectInfo`), not `chain`.
4. **The speed counts a turn and a zoom.**
   - `createMotion().see(total, info, height, width = height * 16 / 9)`, with the total's turn and zoom 0 and 1 where
     missing; `render.js` passes the real width. The kept answers hold turn and zoom with x and y.
   - The speed is the mean of the lengths of the four corners' moves between the kept total and now, in frame heights a
     second, each corner's move `T_now(p) - T_then(p)` for p the frame's corners about its middle. Compute it so that
     equal totals give exactly 0 and a pure shift gives exactly today's speed (the shift taken before the turn and zoom
     are applied).
   - A turn or a zoom then dims the effects that say `dims`, and calms `settle`, as a pan does. That is intended.
5. **A helper that carries a place.** In `web/lib/follow.js`, pure, for Node as well as the page:
   `carry(then, now, point, width, height)` gives where a point found when the total was `then` is now (the map of
   `now` after the inverse of the map of `then`, about (width / 2, height / 2)), and `carried(then, now)` gives
   `{ turn, zoom }` between the two.
6. **The figures go with the room.** In `web/effects/apparitions.js`:
   - Each thing's place is carried by `carry` from the total of the frame it was found in. `poseOf` is called with the
     place as found (the unmoved `kept.place`), and the pose it gives is carried: its anchor by `carry`, its size times
     the zoom since, and its turn the turn since. A walker's, scuttler's or insect's path then turns and scales with the
     room. `poseOf` and `middleOf` keep their positional arguments (the tests call them); a turn or zoom goes in as an
     optional seventh argument or is applied outside them.
   - A figure turns about its middle (its place), not its feet: the feet anchor is the middle plus the turned
     half-height, times the zoom.
   - The fragment shader turns `rel` by the turn before the cull box and the shape, for kinds 0, 1 and 4 (figure,
     walker, strider), widens the cull box to hold a turned figure, and adds the turn to `uAngle` for spiders and
     insects. Mind the sign: the shader's `rel` has y up, and the turn is clockwise on a y-down screen.
   - `seen.placed` gains `turn` and `scale` for each thing as drawn (not `lean`, which `pose` already uses for the stir).
   - Where the turn since is exactly 0 and the zoom since exactly 1, the arithmetic of today is kept, so that a still
     picture gives the same bytes.

## Checks

Measure today's figures before you edit, from the commit this order is on, and give them beside the new ones. Steps are
measured in Node with `stepBetween` on pairs made in the test: small pictures of 160 by 90 as the follow makes them
(640 by 360 at a box of 4, as `forestSmall()` does), the second drawn from the first by a known map with bilinear reads
and edges held.

1. **Steps found.** Pictures: `docs/images/forest.png`, the moss photograph `docs/images/source.png`, and the room scene
   of `tools/scenes.py`, made in the test by importing `scenes()` from the file by its path, as
   `web/tests/patterning.test.mjs` lines 88 to 113 do. Turns of 0.5, 1 and 2 degrees each way and zooms of 0.98 and
   1.02, each with and without a shift of 2 small pixels.
   - Forest and moss: the turn within 0.1 degree, the zoom within 0.002, the shift within 0.2 small pixel.
   - The room, which has less structure: the turn within 0.2 degree, the zoom within 0.005, the shift within 0.2.
   - Pure shifts of the forest (pairs made in the test; `follow.test.mjs` has none): the shift as today's within 0.05
     small pixel, the turn under 0.05 degree, the zoom within 0.001 of 1.
2. **A run's total.** On the forest only (the room under-reads a long turn): 60 frames made in the test, each the last
   turned 0.5 degree about its middle, zoomed 0.2 percent and shifted 3 pixels to the right, the truth being the
   composition of the 60 known maps. The total turn is within 1.5 degrees of the truth's, the zoom within 0.003, and the
   middle's move within 3 pixels. Say how far the middle's move would be off if the steps were added and not composed
   (it must be more than 3 pixels, or make the shift larger until it is).
3. **No drift on a pan.** The forest windows of `web/tests/followtools.mjs`, panned 12 and 5 pixels a frame for 300
   frames through `createFollow`: the total zoom within 0.98 to 1.02 and the total turn under 1 degree. If it drifts
   further, stop and report the figures; do not loosen the bound.
4. **Carry.** `carry` takes a point through a turn of 10 degrees and back to where it was within 1e-6 pixel, and
   `carry(t, t, p, w, h)` is p within 1e-9.
5. **A figure stays by its door.** In the page, a run of the forest turned 10 degrees about its middle over 20 frames
   (a rotating window: a new helper in `followtools.mjs`, drawn from a larger picture so that no corner is empty), with
   `apparitions` at a seed that places a standing figure at least 100 pixels from the middle (say which). Its drawn
   middle is within 3 pixels of its place carried by the known map, and its drawn turn (`seen.placed`) within 1 degree
   of 10. The same with a zoom to 1.1 over 20 frames: its drawn size within 3 percent of 1.1 times its first.
6. **Nothing else moves.** Every existing test of `web/tests/follow.test.mjs`, `one-follow.test.mjs`,
   `apparitions.test.mjs` and `stick.test.mjs` passes. The only lines of them that may change are the ones that compare
   the follow's whole answer to `{ x: 0, y: 0, cut: … }` (`follow.test.mjs` lines 53, 56, 59, 61, 76 and 241), which gain
   `turn: 0, zoom: 1` and nothing else. The noise test (`follow.test.mjs` line 197) passes with its bound as it is; if it
   does not, stop and report the figures. On a still picture every effect's output is the same bytes as before.
7. **Intensity 0 and repeatability.** The deliriant draft at 0 over the turning run of check 5 is the input unchanged,
   and two draws of the same run give the same pixels.
8. **Breaks.** (a) The turn held at 0 in `stepBetween`: check 1 fails. (b) The zoom held at 1: check 1 fails. (c) The
   steps added in place of composed: check 2 fails. (d) `apparitions` carrying by the shift alone: check 5 fails. (e) The
   speed as the length of the mean of the corners' moves: a test of a pure turn's speed (new, beside the speed tests of
   `follow.test.mjs`) fails. Restore each and say what failed.
9. **Time.** The follow's time a frame (`timing.follow`) on the forest windows panned 12 and 5 a frame, before and after,
   on your machine.
10. **The look.** One sheet: the room scene turned 10 degrees over 20 frames (rotated in the page from a larger canvas)
    under the deliriant draft at 1, a frame at 0, 10 and 20, before and after, with a standing figure in view. Put it in
    `docs/reports/FX-72/` (a .jpg under 400,000 bytes) and say what you see.

## Bounds

`web/lib/follow.js`, `web/lib/render.js` (lines 365 to 415 only, not `chain`), `web/effects/apparitions.js`,
`web/tests/follow.test.mjs` (new tests, and only the lines named in check 6 changed), `web/tests/followtools.mjs` (a
rotating window), `web/tests/one-follow.test.mjs` and `web/tests/apparitions.test.mjs` (new tests only), their rows of
`docs/TESTS.md`, the lines on the follow and `apparitions` in `web/README.md`, and the report. `stick.test.mjs` must pass
unchanged. Not `projections.js` or any other effect. The main session keeps `docs/PLAN.md`, `docs/PROGRESS.json` and
`docs/LOG.md`. FX-71 (merged into the session branch at 1bf7958) changed `chain` and `projections.js`; this order starts
after it, so there is nothing to rebase. Run `npm test` for the touched test files and the quick Python tests before
each commit, push to `fx-72`, and read the CI run on your head.

## Round 2 (21:56): the main session's answers to round 1

Round 1 stopped with two checks failing (`docs/reports/FX-72.md`, 57df373): check 6's misreading on a pan, 2.006 px against
2, and check 2's total zoom, 1.1170 against 1.1251. Both come from small biases in the steps found, which composing adds up.
The report's evidence is good: the solver's answer fits the pictures better than the truth does. These are the answers.

1. **A pan read as a slow turn (check 6): a dead band on each step's turn.** A step whose turn is smaller than
   `STILL_TURN` counts as a turn of 0; a larger turn is kept whole, not reduced. `STILL_TURN` is 0.01 degree a step
   (guessed: about twice the bias measured on pure pans, 0.003 to 0.005 degree). Before setting it, measure the largest
   turn found a step on every pure pan the tests use (`follow.test.mjs`'s windows, `one-follow.test.mjs`'s pans, and pans
   of the moss and the room in Node). If any is over 0.007 degree, stop and report the figures instead. The zoom has no
   dead band. In `web/lib/follow.js`'s comment and in `web/README.md`'s limits, say what it costs: a turn slower than
   0.01 degree a frame (0.3 degree a second at 30 frames a second) is not followed. Add a test that a pure turn of 0.02
   degree a step over 300 forest windows is followed (the total within 1 degree of 6 degrees, as check 3 holds a pan to under 1 degree), and give in the report
   what a turn of 0.005 degree a step comes to (expected: 0).
2. **A turn read as a slight zoom out (check 2): draw the turned windows as a camera would, and keep the bound.** The
   windows of check 2 are drawn by the canvas's own resampling at each angle. That blur, which changes with the angle, is
   not in a camera's frames. Draw each `turnedAt` window at 4 times its size, then average it down by 4 by 4 blocks (a box,
   in code, not the canvas's own scaling), and measure check 2 again. The bound stays 0.003. If the zoom still misses it,
   do not stop: give the figures for both ways of drawing, finish the rest, and the main session will judge. Report check 1
   on the new windows too.
3. **Finish what round 1 left.** Check 5 (a figure stays by its door on a turning window), check 7 (intensity 0 and
   repeatability over the turning run), the breaks of check 8, the time of check 9, the sheet of check 10, and the rows of
   `docs/TESTS.md` and `web/README.md`. For the sign of the shader's turn, which round 1 worked out on paper, add a break
   that flips it and show that check 5 fails.
4. **The time.** Round 1 measured the follow at 28 to 35 ms a frame against 23 to 25 today. Report it again with the dead
   band in place. If it is over 30 ms on the (8, 3) pan, find where the time goes and say so; do not rewrite the solver for
   speed in this round.

Start from the patch: `git apply docs/reports/FX-72/work-in-progress.patch` on `fx-72`. Merge the session branch into
`fx-72` if you like (it has moved since 0047728, by page tests and documents only). Commit the code once the touched tests
pass, and delete the patch file in that commit. The bounds are as before.
