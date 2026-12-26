# FX-112: DMT's place opens in its own colours

> **Status 2026-12-26:** written, tried by the main session, read by a second reader and rewritten after it.

**Branch:** `dr-20-dmt`. **For:** the builder session that did DR-20 and FX-111 there, on Opus 5.6. Merge `ccr-3336c323-o8d9o0` into the branch first: this order is on it. **Budget:** an hour and a half. Commit after each step.

## Why

DMT's place opens at about 0.62 on the slider. Up to 0.8 two things are weak (DR-20's report, `docs/reports/DR-20/dmt.md`, finding 4):

- **With the slider held between 0.62 and 0.8, every version has the same colours,** and they change at once above it. The cause is one line: the space is drawn in the colours of `at?.world?.name ?? 'rainbow'`, and `at` is null while `places` is 0.
  This is so only where the level set is under 0.8, and in lone stills. `places` is steady, so it is read at the level set. The default course is set higher, and its climb has its world's colours already.
- **The opening is a small round window until 0.72.** In the 20 of 32 versions that do not open whole, the picture at 0.7 is a white ringed honeycomb with a disc in it a third of the height across. This is so on the slider and in every climb: the default course goes slowly from 0.52 to 0.78 (`comeup`).

**The owner's words this is for:** much more colour in DMT; different versions show different things.

`FX-112/trial.jpg` shows versions 0 to 11 at 0.7 on the hillside, second 13, lone stills: today on the left, the trial on the right.

## Do

1. **The colours.** In `web/effects/geometry.js`, where the space's uniforms are made (`spaceOf({ ... world: ...`), the world is the run's own whether `places` has brought a stay or not: `(at?.world ?? worldOf(placeSeed)).name`. No new parameter. A blend from the rainbow to the world's colours was tried and is no good: half way it is grey and muddy.
2. **The opening.** In `web/profiles/dmt-draft.json`, the open list's `geometry`, `iris` becomes `[[0, 0], [0.62, 0], [0.625, 0.03], [0.65, 0.12], [0.7, 0.45], [0.76, 1], [1, 1]]`. It was 0.1 at 0.68, 0.3 at 0.72 and 1 at 0.76.
3. **The words.** What each of these says of the colours below 0.8 and of `iris`: the comments of `geometry.js` on `places`, the `does` of `space` and `places`, `docs/page/prototypes.md`, `docs/EFFECTS.md`, `docs/PROFILES.md`, the profile's `source` for `geometry`, and the comment at the head of test 17 in `web/tests/geometry-being.test.mjs`, which says that below the first places every version is drawn in the rainbow's colours. A guessed figure is called guessed.
4. **The README's grid.** Its DMT picture at 0.75 changes. Run `node tools/readme_screenshots.mjs`, look at the DMT row, and commit `docs/images/profiles.jpg` alone: the tool also writes `page.jpg` and `phone.jpg`, which stay as they are.

**Not in this order:** `painted`. A curve that took more of the scene out of the walls by 0.8 was tried. It gave the slider half as much again to do there, and made version 1 a fifth darker from 0.65 to 0.8, so it was left out.
The line of step 1 alone makes some versions darker up to 0.8 (version 1 from 126 to 105, version 6 from 124 to 106). That is their world's colours and is accepted: report it. In the versions that open whole the slider still does little there, and that stays so.

## Done when

Blinks off (a copy of the draft with `closed` of `blinks` at `[[0, 0]]`), unless said. Lone stills: `tools/compare.mjs`, with files of different names, since it names its tiles by them. Courses: `docs/work-orders/DR-19/look.mjs`.

1. **Every world shows.** At 0.7, second 13, versions 0 to 31, the hillside: the name of each version's world. Over all pairs of versions the mean difference is not lower than today's, and the least is higher. In the trial at 384 by 216 the mean went from 73.3 to 76.1 and the least from 36.2 to 48.3.
   A sheet of versions 0 to 11, before and after, for the room (`web/scenes/room.jpg`); the hillside's is `trial.jpg`.
2. **A test for it,** drawing `geometry` alone and small: with `space` 1 and `places` 0, two seeds of different worlds, neither of them the rainbow, draw what `spaceOf` gives with that world, and not what it gives with `rainbow`. Break: the old line.
3. **The top is untouched.** At 0.95 and at 1, versions 0 to 3, whole courses, one frame at each of 12, 15 and 18 s: equal to today's to the byte. The largest difference in lone stills at 0.95 was 0 in the trial, six versions.
   Behind closed eyes: show from the values that in the closed list `space` above 0 always comes with `places` above 0, at every level set and every level of a frame, so that the new branch is never taken there.
4. **The levels.** Versions 0, 1, 2, 3, 6 and 9, second 13, at 0.65, 0.7, 0.75 and 0.8: mean light, colour (the largest channel less the smallest) and the mean difference between neighbours, before and after, and a sheet. In the trial version 0's light went 186, 179, 149, 150 for 185, 190, 160, 152, and its colour 71, 87, 122, 114 for 72, 70, 88, 93.
   Three versions of 32 have less colour at 0.7 than today by more than a tenth: 1, 9 and 23. Version 9's cold world is the palest (67 for 123). That is the world's own and is accepted: write the figures down, and compare 9 with the other cold versions at 0.7 (3 and 4).
   Run `node tools/sweep.mjs dmt-draft` before and after, and report every mark it makes.
5. **The climb.** The default course at 1 on `play:hillside`, 12 frames a second, second 4 to 9, versions 0, 2 and 3, before and after: a sheet of one frame every half second. Read `iris` from the course's values at each twelfth of a second: its largest step is not larger than today's (the steepest slope falls from 17.5 to 9.2 a unit of level). Then version 2 with the blinks as the draft has them.
6. **An upright picture.** 390 by 844, version 3, at 0.65, 0.7 and 0.75. The disc passes the frame's half width at about 0.695, for 0.727 today (worked out, not drawn): look whether it is so.
7. **At intensity 0** versions 0 to 3 give the input itself.
8. **The flash count** at 12 frames a second, before and after: the default course at 1, second 3 to 9, versions 0, 2 and 3; and version 0 with the level set at 0.78, second 10 to 20. The gold world changes its palette 1 to 1.33 times a second from about 0.76, which it did not do there before. There is no limit to meet: count it and write it down.
9. **The tests that read the draft or `geometry` pass** in CI's browser, and the quick Python tests of `CLAUDE.md`. A test that held an old curve is changed to hold the new one, and named in the report. New tests pass on a machine six times slower.
10. **CI on your branch passed,** read by you on your head commit, after merging the session branch.

## Report

`docs/reports/FX-112.md`, as `.claude/agents/sn-builder.md` has it. What got worse, first. Pictures under `docs/reports/FX-112/`. Do not say whether anything is like the real thing.
