# FX-74: the follow's coarse search on repeating lines, and the guard held to a test

> **Status 2026-12-08:** written by the main session at 23:33, from FX-72 round 3's report (`docs/reports/FX-72.md`, "The
> room's pans in Node, and the guard", and its breaks c and g). For a builder, after FX-72 merges. Page only (`web/lib/`
> and its tests). One round. A short report: `docs/reports/FX-74.md`.

## Why

FX-72 made the follow find each frame against a kept key frame (`createTrack`, `web/lib/follow.js`). Its answer is taken
only where it fits the key at most twice as badly as the last frame fits now at the coarse search's shift (the guard,
`FIT` and `FIT_FLOOR`); otherwise one step is composed onto the total and now becomes the key (the fallback). Both are
guessed, and no test fails when either is taken out (FX-72's breaks c and g). On the test pictures the fallback is taken
0 to 3 times in a run, so neither matters there.

The builder found pictures where both matter: windows of 960 by 540 cut from the room scene made at 1920 by 1080, at a
box of 6, so that a pan of (6, 2) pixels a frame is (1, 1/3) small pixel.

| Room at a box of 6 | With the guard | Without it | Bound |
| --- | --- | --- | --- |
| (6, 2) for 96 frames, the total | (-569.1, -217.8) against (-570, -190): 28 px off | (-570.0, -189.1): 1 px off | 3 |
| (12, 5) and back for 300 frames, the zoom | 1.0000 to 1.0245 | 0.7905 to 1.0067 | 0.98 to 1.02 |

With the guard, the (6, 2) pan takes the fallback once, at a step where the coarse search read the move down as -2.5 to
-3.5 small pixels for a truth of -0.33; that step's error stays in the total. Without the guard, nothing stops a key
frame's answer that has slid to a wrong zoom.

The main session's reading of the cause (`coarse`, `search`): the coarse search is a pyramid of halved pictures. It
searches the whole reach only at the top level, then only one small pixel either way at each finer level about twice the
level above's answer. The room's floorboards are a row of like lines (`tools/scenes.py`, `room`, one every 46 pixels at
the frame's foot, slanting toward the wall), so a shift along the boards or a board's spacing across them matches nearly
as well as the true one, and a wrong pick at the top cannot be undone below. This reading is not measured: measure it
first (check 1).

## What to build

1. **The coarse search keeps to the right shift on repeating lines.** Mend `coarse` so that the room's pans at a box of
   6 are read right at every step. The way is yours, with these limits: whole-pixel shifts as now; the cut's test
   (`plain <= CUT`) on the shift chosen; no more than 2 ms more a frame at 960 by 540 in the page (the follow's median,
   `timing.follow`). Ways that fit: more than one candidate carried down the pyramid (the best few at the top, each
   followed to the finest level, the least held cost there kept); a candidate at the last step's shift (a camera's move
   changes little from frame to frame), compared at the finest level; a wider search than one either way at the finer
   levels. Say which you chose and why, with the figures of check 1 for the ones you tried.
2. **The guard, held.** With the coarse search mended, the guard (`FIT`, `FIT_FLOOR`) should be what holds the zoom on
   the (12, 5) run. If a figure of it has to change to meet check 2, change it, say why, and keep it guessed.
3. **Nothing else.** `stepBetween`'s answers on FX-72's check 1 pairs, the window pans of `follow.test.mjs` and every
   pan of `one-follow.test.mjs` are within their bounds as now. The follow's API is unchanged.

## Checks

1. **Measure first**, on the order's commit: for the room at a box of 6 panned (6, 2) for 96 frames, every step whose
   coarse shift differs from the truth by more than one small pixel, with the level at which the wrong pick was made
   (the top, or a finer one). Give the list. If the wrong picks are not made at the top, stop and report the list:
   the reading above is then wrong, and step 1's ways may not fit.
2. **The room at a box of 6**, in Node, through `createTrack`: the room scene at 1920 by 1080, windows of 960 by 540 cut
   from it, each window's small picture at a box of 6, made as FX-72's builder made them for its report (its way is in
   its report and on the branch `fx-72`; `tools/scenes.py` draws the room at 640 by 360 only, so if it was scaled, say with what).
   Give today's figures on these pictures beside FX-72's, and put the way they are made in `web/tests/follow.test.mjs`
   beside `roomOf`.
   - Panned (6, 2) pixels a frame for 96 frames: within 3 pixels of the truth, with the guard as built.
   - Panned (12, 5) and back for 300 frames, as the box-4 test does: the zoom within 0.98 to 1.02.
   - The coarse search alone (`coarse`, through a test export if you need one) on the (6, 2) pan: no step more than one
     small pixel from the truth.
3. **The tests of FX-72 pass**, every one, with no figure changed: `follow.test.mjs`, `one-follow.test.mjs`,
   `apparitions.test.mjs`, `stick.test.mjs`.
4. **Time.** The follow's median milliseconds a frame on the three pans of FX-72's report ((6, 2) for 96 frames, (12, 5)
   and (8, 3) for 60), today and after, in the same sitting. Each within 2 ms of today's.
5. **Breaks.** (a) The coarse search put back as today: check 2's third test fails. (b) The guard taken out (FX-72's
   break g): check 2's second test fails. (c) The fallback's step added in place of composed (FX-72's break c): say
   whether anything fails now. If nothing does, say so; do not make a test for it.

## Bounds

`web/lib/follow.js` (`coarse`, `search` and what they use, and `FIT` and `FIT_FLOOR` if step 2 needs it; the file's
comment where it describes them), `web/tests/follow.test.mjs` (new tests and their helpers), the row of `docs/TESTS.md`
for that file, `web/README.md`'s lines on the follow's limits if a figure there changes, and the report. Not
`createTrack`'s logic beyond the guard's figures, not `apparitions.js`, not `render.js`. The main session keeps
`docs/PLAN.md`, `docs/PROGRESS.json` and `docs/LOG.md`. Run `npm test` for the touched test files and the quick Python
tests before each commit, push to `fx-74`, and read the CI run on your head.
