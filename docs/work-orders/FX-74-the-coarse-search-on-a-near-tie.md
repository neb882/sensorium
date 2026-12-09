# FX-74: the follow's coarse search on a near-tie, and the guard held to a test

> **Status 2026-12-08:** written by the main session at 23:33, from FX-72 round 3's report (`docs/reports/FX-72.md`, "The
> room's pans in Node, and the guard", and its breaks c and g); read by `sn-reader` and rewritten at 23:41 from its
> findings and measures (the wrong picks are a near-tie at the top level, not shown to come from the room's lines; the
> path of the pan named; a time bound the plain ways can meet). For a builder, after FX-72 merges. Page only
> (`web/lib/follow.js` and its tests). One round. A short report: `docs/reports/FX-74.md`. Builder started at 01:23 from e52675c, on `fx-74`. Built (`NEAR` 3 and an early exit; report `docs/reports/FX-74.md`) and merged into the session branch at 03:14; its CI failed only on the no-hold check that HK-29 round 3 mends.

## Why

FX-72 made the follow find each frame against a kept key frame (`createTrack`, `web/lib/follow.js`). Its answer is taken
only where it fits the key at most twice as badly as the last frame fits now at the coarse search's shift (the guard,
`FIT` and `FIT_FLOOR`); otherwise one step is composed onto the total and now becomes the key (the fallback). Both are
guessed, and no test fails when either is taken out (FX-72's breaks c and g): on the test pictures the fallback is taken
0 to 3 times in a run.

FX-72's builder found pictures where they matter: windows of 960 by 540 cut from the room scene at 1920 by 1080, at a
box of 6, so that a pan of (6, 2) pixels a frame is (1, 1/3) small pixel a frame. The reader of this order made the same
in Node (below, "The pictures") and measured on FX-72's head:

| Room at a box of 6, in Node | With the guard | Without it | Bound |
| --- | --- | --- | --- |
| windows from (0, 0) moving (+6, +2) a frame, 96 frames: the total | (-568.6, -231.3) against (-570, -190): 41 px off, one fallback, at step 90 | (-570.0, -189.4) | within 3 px |
| windows moving (12, 5) a frame and back, 300 frames: the zoom | 0.9779 to 1.0009 | 0.7889 to 1.0052 | 0.98 to 1.02 |

FX-72's builder's own figures, from pictures made in the page, differ (28 px off; zoom 1.0000 to 1.0245 and 0.7905 to
1.0067) but have the same shape. Other starts of the (6, 2) pan pass today ((0, 100), (200, 0), (200, 100), (300, 200),
(385, 300) and (100, 250): 0.1 to 0.7 px off, no wrong coarse step), so the start is part of the test.

**The cause, measured by the reader.** On the failing pan only steps 87, 88 and 89 are more than one small pixel off,
and all three come out (-1, -4) against a truth of (-1, -1/3); their plain cost (0.43 to 0.45) is under `CUT` (0.6), so
the cut's test does not catch them. The coarse search is a pyramid: 160 by 90, 80 by 45, then 40 by 22 at the top, where
it searches the whole reach (3); below, it searches only one pixel either way about twice the level above's answer.
The wrong pick is made at the top. There the truth is about a quarter of a pixel, so the whole shifts nearest it nearly
tie (held cost 0.122 against about 0.13), and the top picks (-1, -1) or (0, -1). By the finest level the true shift is
one pixel outside the window searched: its held cost there is 0.111, against 0.142 at the pick. Whether the room's
floorboards make the near-tie more likely was not measured.

## What to build

1. **The coarse search keeps to the right shift through a near-tie at the top.** The way to try first: search further
   than one pixel either way at the levels below the top (the reader measured ±3 at both: 0 wrong steps in 25 pans that
   gave 11 today, at about 2.7 ms more a call in Node), with an early exit in `costAt` that stops summing a shift once
   its held sum is over the best mean so far times this shift's count, which picks the same shift for less work. If you
   take another way, say why, with its figures. Ways the reader measured that fall short: the best 3 from the top (8
   wrong of 11), ±2 below the top (8 of 11), a candidate at the last step's shift compared at the finest level (5 of
   11; an error carries forward). The best 8 from the top reached 0 at about 3.5 ms more a call.
   Whole-pixel shifts as now; the cut's test (`plain <= CUT`) on the shift chosen.
2. **The guard, held.** With the search mended, the guard should be what holds the zoom on the (12, 5) run. The reader's
   ±3 trial gave 0.9836 to 1.0002 with the guard (two fallbacks) and 0.7844 without. That is 0.0036 inside the bound: if
   `FIT` or `FIT_FLOOR` has to change for check 2, change it, say why, and keep it guessed.
3. **The statements that go.** If the mend works, take out "the coarse search misreads some steps of a pan of the room"
   from `web/lib/follow.js` (its comment, near lines 38 and 39) and from `web/README.md` (near line 1680), and say what
   is left.
4. **Nothing else.** The follow's API is unchanged. Export `coarse` for the tests only (as a named export with a comment
   saying so), and if its arguments change, the tests pass them.

## The pictures

In Node, in `web/tests/follow.test.mjs` beside `roomOf`: the room scene of `tools/scenes.py` (640 by 360, as `roomFile`
makes it) scaled three times to 1920 by 1080 with bilinear reads; each window of 960 by 540 cut from it at a whole-pixel
corner; each window's small picture the mean of linear luminance over boxes of 6 (160 by 90), as `smallOf` does at a
box of 4. Say in the test's comment that these are not FX-72's pictures made in the page, and that their figures differ.

- **The (6, 2) pan:** the window's corner at (6i, 2i) for frames i = 0 to 95. The truth after frame 95 is (-570, -190).
- **The (12, 5) pan and back:** the corner at (bounce(12i, 960), bounce(5i, 540)) for i = 0 to 299, with `bounce` as
  the box-4 test has it.

## Checks

1. **Today fails.** On the commit you start from, before you edit: the three tests of check 2 run, the first and
   third fail, and the second is near its bound or over it (the reader measured 0.9779). Give their figures. A step is "wrong" where either of its coarse shift's two axes differs from the truth
   by more than one small pixel. If the wrong steps are not 87 to 89, or the wrong picks are not made at the top, give
   the list and the level of each, and go on.
2. **The new tests**, through `createTrack` and `coarse`:
   - The (6, 2) pan: the total within 3 pixels of (-570, -190), with the guard as built.
   - The (12, 5) pan and back: the zoom within 0.98 to 1.02, with the guard as built.
   - `coarse` alone on each step of the (6, 2) pan: no wrong step.
3. **The tests of FX-72 pass**, every one, with no figure changed: `follow.test.mjs` (watch the forest upside down, which
   must still be a cut), `one-follow.test.mjs`, `apparitions.test.mjs` and `stick.test.mjs`.
4. **Time.** In Node: the median milliseconds of one `createTrack.at` over the (6, 2) pan, today and after, in one
   sitting. In the page: the follow's median (`timing.follow`) on FX-72's three pans ((6, 2) for 96 frames, (12, 5) and
   (8, 3) for 60 frames at 960 by 540), each pan run five times today and five times after, alternating, and the median
   of each five. The page's runs of the same code differed by up to 3.6 ms in FX-72's report, so give every run. Bound:
   the page's median no more than 3 ms over today's on any pan. If it is over, give the figures and stop at the
   best way you have.
5. **Breaks.** (a) The coarse search put back as today: check 2's first and third tests fail. (b) The guard taken out:
   check 2's second test fails. Restore each and say what failed and with what figures.

## Bounds

`web/lib/follow.js` (`coarse`, `search`, `costAt` and what they use, the test export of `coarse`, `FIT` and `FIT_FLOOR`
if step 2 needs it, and the comment where it describes them), `web/tests/follow.test.mjs` (new tests and their helpers),
the row of `docs/TESTS.md` for that file, `web/README.md`'s line on the coarse search, and the report. Not
`createTrack`'s logic beyond the guard's figures, not `apparitions.js`, not `render.js`. The main session keeps
`docs/PLAN.md`, `docs/PROGRESS.json` and `docs/LOG.md`. Run `npm test` for the touched test files and the quick Python
tests before each commit, push to `fx-74`, and read the CI run on your head.
