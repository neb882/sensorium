# FX-72: the scene turns and zooms, and the figures in the room go with it

> **Status 2026-12-08:** written by the main session at 19:56, step 3 of the owner's picks of 2026-12-06 (`docs/PLAN.md`); read and rewritten at 20:04; a builder on `fx-72` from 20:05; round 1 stopped (57df373: checks 2 and 6 fail by small biases); round 2 written at 21:56; round 2 stopped at its precondition (52cf19b); the adviser asked at 22:29; round 3 written at 23:06, below; round 3 built (4900a08), its CI failed one test of `moved-and-misread.test.mjs`; round 4 written at 23:50, at the end.
> **2026-12-08:** for a builder. Page only. Page tests, one round and a look. A short report with its sheet:
> `docs/reports/FX-72.md`. Round 4 built (b6a18fd); its CI failed only save-decoded's recorder count, outside its files (HK-29); merged into
> the session branch at 01:23 (e52675c).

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

## Round 3 (23:06): each frame against a kept key frame

Round 2 stopped at its own precondition (`docs/reports/FX-72.md`, 52cf19b). A pure pan of the room read as a turn of up to
0.0366 degree a step, so a dead band of 0.01 could not tell a pan from a slow turn. The main session asked the adviser, who
built the design below in a scratch copy of 0047728 with the patch and ran this order's page tests on it. Its figures are
in the table under item 6. Round 2's dead band (its item 1) and its windows drawn at 4 times (its item 2) are dropped.
Round 2's item 3 (finish what round 1 left) and item 4 (the time) stand.

1. **The design.** Stop composing a step onto the last total each frame. Find each frame's turn, zoom and shift directly
   against a kept key frame, started from the last frame's answer, and take a new key only when the overlap falls. The
   follow keeps the key's small picture, `K` (the total at the key, in pixels), `rel` (the map from the key to the last
   frame, in small pixels) and the last small picture.
   1. Run the coarse whole-shift search between the last frame and now, as today. A cut keeps the total and makes now the
      key.
   2. Run the patch's six-unknown refinement from the key to now. Start it at `rel`'s a and b, and at `rel`'s shift plus
      the coarse shift. Keep `REFINE` at 12, and loosen its early stop ten times (shift 1e-3, a and b 1e-5).
   3. Accept the answer only if all of these hold (all figures guessed):
      - the pixels counted are at least 0.35 of the inside;
      - the step it implies (the answer after the inverse of `rel`) is within `MOST_TURN` and `ZOOMS`;
      - its fit is at most max(2 times the step's fit, 0.03). A fit is the mean of min(|difference|, `HELD`) over the
        softened pair at the map found. The step's fit is the same for the last frame to now at the coarse shift.
   4. If it is accepted, `rel` is the answer, and the total is `rel` in pixels after `K`.
   5. If not, compose the patch's `stepBetween` step onto the total and make now the key.
   6. Take a new key (key = now, `K` = the total, `rel` = no move) when the share counted is under 0.6, `rel`'s turn is
      over 0.2 radian, or its zoom leaves 0.8 to 1.25 (guessed).
   7. A first frame, or a frame that is not the next, takes a step of 0 and becomes the key. `follow.step` is the total
      after the inverse of the total before.
   8. The core is a pure `createTrack()` that Node can run, exported from `web/lib/follow.js`, with `createFollow` as its
      shell over the graphics card's small pictures.
2. **The prototype.** `docs/reports/FX-72/keyed-prototype.patch` is the adviser's `web/lib/follow.js`, as a diff against
   that file with `work-in-progress.patch` applied. Apply the work-in-progress patch first, then this one. It is a
   scratch: it carries switches for the ways it tried (`followOptions`, `followLog`, and `createTrack`'s `mode`, `band`,
   `sig`, `hint`, `predict`, `guard` and the rest). Keep only the way above, which is `mode: 'key'`, `guard: 'fit'`,
   `fit: 2`, `fitFloor: 0.03` and `tol: 10`. Take out every other switch and the log, and write the comments in the
   file's own way. Delete both patch files in the commit that lands the code.
3. **The checks change.**
   - Check 1 stands as it is.
   - Check 2 is tightened: the total turn within 0.2 degree, the zoom within 0.001 and the middle's move within 1 pixel.
     Draw the windows as rounds 1 and 2 did, with the canvas's own resampling.
   - Check 3 is tightened: the total turn under 0.1 degree, and the middle's move within 2 pixels of the truth (the
     adviser measured 0.4).
   - Check 6's bound for the misreading stays 2 pixels.
   - Three new checks, in Node through `createTrack`, on small pictures made as check 1 makes them:
     - a slow turn: the forest turned 0.005 degree a step for 300 steps is followed to within 0.1 degree of 1.5 degrees;
     - the room panned (6, 2) for 96 frames: the total within 3 pixels of the truth;
     - the guard: the room panned (12, 5) and back for 300 frames keeps the total zoom within 0.98 to 1.02.
4. **The breaks change.** Round 1's break (c), the steps added in place of composed, stays for the fallback. Add:
   - a new key every frame: check 2 fails (the adviser saw round 1's figures come back, the zoom off by 0.008 and the
     middle by 2.5 pixels);
   - the guard of item 1.3 taken out: the guard's check fails (the adviser saw the zoom reach 0.79);
   - the shader's turn flipped: check 5 fails (round 2's item 3).
5. **What it costs, for `web/README.md`'s limits and the comment in `follow.js`.** Say it plainly; these are the
   adviser's figures, to be measured again:
   - A fast turn on a scene with little in it is followed worse: at 2 degrees a step on the room over 12 frames, keyed is
     5.7 pixels and 0.74 degree off, against 3.0 and 0.29 composed.
   - The total depends on which frames were keys.
   - One turn, zoom and shift against a key up to 40 percent of a frame away cannot express a real pan's perspective or
     parallax. No camera footage was measured.
   - The coarse search misreads some steps of the room's (12, 5) pan (y as -4 or -5 small pixels for -1, on seven steps).
     Today's follow is 171 pixels off there, and keyed is no worse (148 against 154 composed). That is today's fault and
     is not this order's to mend; the main session will order it.
6. **What the adviser measured** (in the page with the patch's tests, and in Node), for the report to set its own beside:

   | Check | Round 1 | Keyed | Truth or bound |
   |---|---|---|---|
   | 2: total zoom after 60 frames | 1.1170 | 1.1251 | 1.1251 |
   | 2: the middle's move off by | 2.63 px | 0.02 px | 3 |
   | 3: largest turn on the 300-frame pan | 0.199 degree | 0.013 degree | under 1 |
   | 6: misreading on the (6, 2) pan | 2.006 px (today 0.87) | 0.22 px | 2 |
   | Room panned (6, 2) for 96 frames, Node | 33 px composed (today 46) | 1.0 px | |
   | Median time a frame on pans (6, 2), (12, 5), (8, 3) | 27.0, 26.3, 32.8 ms (today 18.4, 21.1, 21.3) | 18.5, 18.1, 25.1 ms | |

   All of `follow.test.mjs` (23 tests), `one-follow.test.mjs` (11), `apparitions.test.mjs` and `stick.test.mjs` (43)
   passed on the prototype.
7. **The time.** If the follow is over 30 ms a frame on the (8, 3) pan on your machine, cap the refinement at 6 steps and
   give the figures both ways (the adviser expects the room's worst to go from about 1.0 to 1.5 pixels).
8. **After the merge** the main session plays a real hand-held clip there and back, where the total should come back to
   no move. If keyed comes back no better than composed, or the guard fires on most frames, the order is narrowed then.
   You do not need a camera clip.

Merge the session branch into `fx-72` before you start (it has moved since 0047728 by AU-23 and documents; none of it
touches the follow). The bounds are as before. Commit the code once the touched tests pass, push to `fx-72`, and read the
CI run on your head.

## Round 4 (23:50): a still scene's total holds to the bit

Round 3 met every bound the order set, and the main session read its diff and its sheet. Its CI run (48186570279, on
4900a08) failed one test that round 3 did not run: `web/tests/moved-and-misread.test.mjs`, "a spider with a body (FX-69):
the body holds still while a leg twitches". The body's parts at frames 72, 77 and 81 differ in the 14th decimal place
(back x 125.47549372026413 against 125.47549372026418). The test asks for the same values: a thing that holds still is
drawn where it was, to the bit. `peripheral-information-misinterpretation` reads only the follow's x and y.

The main session's reading, not measured: on a scene that does not move, the keyed follow refines each frame against the
key again, from a start that differs a little each frame, so its answer lands on slightly different values; the
composing follow of before added a step of exactly nothing for a frame the same as the last. Find the cause before you
mend it, and say what it was.

1. **Mend it in the follow**, so that a frame that does not move the scene leaves the total as it was, to the bit (for
   instance, where the refinement's answer against the key differs from `rel` by less than a figure far under any move
   that shows, keep `rel`; or a frame whose small picture is the last one's, value for value, keeps the total). The
   figure, if one, is guessed. Every figure of round 3's checks stays within its bound; give them again.
2. **A test of it** in `web/tests/follow.test.mjs`: a small picture given to `createTrack` 30 times leaves the total the
   same to the bit after the first, and so does a picture panned for 10 frames and then held for 20 (the total held
   from the first held frame). It fails without the mend.
3. **The failing test passes unchanged.** No figure of it changes.
4. **Run, before you push,** every test file that reads the follow: `follow.test.mjs`, `one-follow.test.mjs`,
   `apparitions.test.mjs`, `stick.test.mjs`, `moved-and-misread.test.mjs`, `long-shadows.test.mjs`, and any other whose
   effect imports `lib/follow.js` or reads `info.moved` (`drifting`, `object-alteration`, `projections`,
   `symmetrical-texture-repetition`, `twitches`: find their test files). Give the list and its result.
5. **Break:** the mend taken out; the new test fails, and so does the failing test. Say what failed.

Merge the session branch (`ccr-3336c323-o8d9o0`) into `fx-72` first if it has moved. Push to `fx-72`, read its CI run, and
add a "Round 4" section to the report.

