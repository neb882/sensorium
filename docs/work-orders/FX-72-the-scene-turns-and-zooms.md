# FX-72: the scene turns and zooms, and the figures in the room go with it

> **Status 2026-12-08:** written by the main session at 19:56, step 3 of the owner's picks of 2026-12-06 (`docs/PLAN.md`); for a reader.
> **2026-12-08:** for a builder. Page only. Page tests, one round and a look. A short report with its sheet:
> `docs/reports/FX-72.md`.

**Branch:** `fx-72`, from the commit this order is on.

## Why

The owner chose, as step 3 of their picks of 2026-12-06, that every effect on a surface follows the camera's shift, turn
and zoom (`docs/PLAN.md`, "The owner's picks of 2026-12-06"). Today the follow (`web/lib/follow.js`, FX-45, WB-52) finds
one shift of the whole picture a frame and sums it over the run; the session hands the sum to every effect as
`info.moved = { x, y, speed }` (`web/lib/render.js`, about line 415). A phone held in the hand turns and moves nearer as
well as sliding. When it turns, a figure of `apparitions` standing by a door stays where it was on the screen while the
door swings round it, and the figure reads as stuck to the glass. On a turn about the frame's middle the shift found is
about 0, so nothing moves at all.

This order is the first half: the follow measures the turn and the zoom, the session hands them on, and `apparitions`
uses them. `projections` takes them in a later order, after FX-71 (which is changing it now) is merged, and the surface
patterns (`drifting`, `symmetrical-texture-repetition`) and the other effects that read `info.moved` after that.

## What to build

Every new figure is guessed and says so beside it.

1. **A step is a turn, a zoom and a shift.** `stepBetween(before, now)` also returns `turn` (radians, positive
   clockwise on the screen, y down) and `zoom` (a factor, 1 for none), about the small picture's middle, so that a
   point p of the scene in `before` is at `c + zoom * R(turn) * (p - c) + (x, y)` in `now`, c the middle. The coarse
   search stays a search of shifts. The refinement of Lucas-Kanade solves for six unknowns in place of four: the shift,
   `a` and `b` of the map `[a -b; b a]` about the middle (turn = atan2(b, a), zoom = hypot(a, b)), the gain and the
   level, with the same weights, edges and number of steps. Each step's turn is held within 0.05 radians and its zoom
   within 0.95 and 1.05 (guessed: a phone turned a quarter of a turn in a second is 0.05 radians a frame at 30 frames a
   second). Where there is no step (`NONE`, a flat picture, a cut) the turn is 0 and the zoom 1. No answer is NaN.
2. **The run's total is a turn, a zoom and a shift.** `createFollow`'s total is the composition of every step since the
   run's first frame, as one map of the same kind about the frame's middle in pixels: `at` returns `{ x, y, turn, zoom }`,
   x and y the move of the frame's middle as today. The steps are composed as maps, not added. A pure shift gives the same
   x and y as today, to within 0.01 pixel.
3. **The session hands them on.** `info.moved` becomes `{ x, y, turn, zoom, speed }`; `movedOf(info)` gives
   `{ x, y, turn, zoom }`, with 0 and 1 where they are missing, so an effect that reads only x and y is unchanged. The
   speed of `createMotion` is the mean move over the frame's four corners, in frame heights a second, so that a turn or
   a zoom dims the effects that say `dims` as a pan does. A pure shift gives today's speed. Change `web/lib/render.js` only
   where it builds `moved` and `effectInfo`, not `chain` (FX-71 changes `chain`).
4. **A helper that carries a place.** In `web/lib/follow.js`: `carry(then, now, point, width, height)` gives where a
   point found when the total was `then` is now that it is `now` (the map of `now` after the inverse of the map of
   `then`), and `carried(then, now)` gives the turn and the zoom between the two. Pure, for Node as well as the page.
5. **The figures go with the room.** `apparitions` carries each thing's place by `carry` from the total of the frame it
   was found in, in place of `kept.x + moved.x - at.x`. Its size is times the zoom since, and it is drawn turned by the
   turn since, about its own place, so that a figure by a door leans as the door does when the phone turns. The
   walkers', stirrers' and scuttlers' own motions are worked out as today and then carried. Where the total has no turn
   and no zoom, every pixel is as today.

## Checks

Measure today's figures before you edit, from the commit this order is on, and give them beside the new ones.

1. **Steps found.** On pairs made in the test from `docs/images/forest.png` and the room scene of `tools/scenes.py`
   (small pictures as the follow makes them, the second drawn from the first by a known map with bilinear reads): turns
   of 0.5, 1 and 2 degrees each way, zooms of 0.98 and 1.02, each with and without a shift of 2 small pixels. The turn
   is found within 0.1 degree, the zoom within 0.002 and the shift within 0.2 small pixel. Today's pure-shift pairs in
   `web/tests/follow.test.mjs` give the same shift as before within 0.05 small pixel, a turn under 0.05 degree and a zoom
   within 0.001 of 1.
2. **A run's total.** A run of 60 frames made in the test from the forest picture, turning 0.5 degree a frame about its
   middle while zooming 0.2 percent a frame: the total turn is 30 degrees within 1.5, the total zoom 1.127 within 0.01,
   and the middle's move under 2 pixels. A run of pure shifts gives the same totals as today.
3. **Carry.** `carry` takes a point through a turn of 10 degrees and back to where it was within 0.01 pixel, and
   `carry(t, t, p)` is p.
4. **A figure stays by its door.** A test that draws `apparitions` over a run of the room scene turning 10 degrees about
   its middle over 20 frames: a placed figure's drawn middle is within 3 pixels of where its place is carried by the
   known map, and its drawn lean within 1 degree of the turn. The same with a zoom of 1.1 over 20 frames: its drawn
   height is within 3 percent of 1.1 times its first.
5. **Nothing else moves.** Every existing test of `web/tests/follow.test.mjs`, `one-follow.test.mjs` and
   `apparitions.test.mjs` passes unchanged. On a still picture every effect's output is the same bytes as before.
6. **Intensity 0 and repeatability.** The deliriant draft at 0 over the turning run is the input unchanged, and two
   draws of the same run give the same pixels.
7. **Breaks.** (a) The turn held at 0 in `stepBetween`: check 1 fails. (b) The zoom held at 1: check 1 fails. (c) The
   steps added in place of composed: check 2 fails. (d) `apparitions` carrying by shift alone: check 4 fails. Restore
   each and say what failed.
8. **A real clip.** The forest clip of the page's tests (`web/tests/` names it) and the camera's test clip, if a test
   has one: give the total turn and zoom over each, and the follow's time a frame before and after on your machine.
9. **The look.** One sheet: the room scene turned 10 degrees over 20 frames under the deliriant draft at 1, a frame at
   0, 10 and 20, before and after, with a standing figure in view. Put it in `docs/reports/FX-72/` (a .jpg under
   400,000 bytes) and say what you see.

## Bounds

`web/lib/follow.js`, `web/lib/render.js` (where it builds `moved` and `effectInfo`, not `chain`), `web/effects/apparitions.js`,
`web/tests/follow.test.mjs`, `web/tests/followtools.mjs`, `web/tests/one-follow.test.mjs`, `web/tests/apparitions.test.mjs`
(new tests in these, none changed), their rows of `docs/TESTS.md`, the lines on the follow and `apparitions` in
`web/README.md`, and the report. Not `projections.js` or any other effect. Run `npm test` for the touched test files and
the quick Python tests before each commit, push to `fx-72`, and read the CI run on your head.
