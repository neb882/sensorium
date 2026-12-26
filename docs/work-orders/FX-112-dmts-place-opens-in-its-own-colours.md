# FX-112: DMT's place opens in its own colours

> **Status 2026-12-26:** written, after a trial of the code and the curves by the main session.

**Branch:** `dr-20-dmt`. **For:** the builder session that did DR-20 and FX-111 there, on Opus 5.6. Merge `ccr-3336c323-o8d9o0` into the branch first: this order is on it. **Budget:** two hours. Commit after each step.

## Why

DMT's place opens at about 0.62 on the slider. From there to 0.8 two things are weak:

- **Every version has the same colours.** DR-20's report (`docs/reports/DR-20/dmt.md`, finding 4) saw that the slider does little from 0.65 to 0.8 and that the colours change at once at 0.8. The cause is one line. The space is drawn in the colours of `at?.world?.name ?? 'rainbow'`, and `at` is null while `places` is 0, which it is up to 0.8. So all 32 versions are drawn in the rainbow world there, and each takes its own in one step as `places` leaves 0.
- **The opening is a small round window until 0.72.** In the 20 of 32 versions that do not open whole, the picture at 0.7 is the same white ringed honeycomb with a disc in it a third of the height across.

The climb of the default course goes slowly from 0.52 to 0.78 (`comeup`), so a visitor sees this stretch for some seconds in every run, and not only on the slider.

**The owner's words this is for:** much more colour in DMT; different versions show different things; no level looks weaker than the one below it.

`FX-112/trial.jpg` shows versions 0 to 11 at 0.7 on the hillside, second 13, lone stills: today on the left, the trial on the right.

## Do

1. **The colours.** In `web/effects/geometry.js`, where the space's uniforms are made (`spaceOf({ ... world: ...`), the world is the run's own whether `places` has brought a stay or not: `(at?.world ?? worldOf(placeSeed)).name`. No new parameter. A blend from the rainbow to the world's colours was tried and is no good: half way it is grey and muddy.
   The closed list's `space` and `places` rise together from 0.8, so nothing should change behind closed eyes. Show that it does not.
2. **The opening.** In `web/profiles/dmt-draft.json`, the open list's `geometry`, `iris` becomes `[[0, 0], [0.62, 0], [0.625, 0.03], [0.65, 0.12], [0.7, 0.45], [0.76, 1], [1, 1]]`. It was 0.1 at 0.68, 0.3 at 0.72 and 1 at 0.76.
3. **What the slider does while the place is whole.** `painted`, the part of the scene's own light in the place's walls, becomes `[[0, 1], [0.64, 1], [0.8, 0.3875], [0.95, 0.3875], [1, 0.35]]`. It was 0.9 up to 0.66, 0.5 at 0.8 and 0.35 at 1. At 0.95 and at 1 it is what it was.
4. **Version 9** comes out greyer at 0.7 than today (`trial.jpg`, the tenth row). Find every version of the 32 whose picture at 0.7 has less colour than today (the largest channel less the smallest, in the mean, by more than a tenth). Where the loss is the world's own pale colours, and the same world is as pale at 0.85, leave it and say so. Where it is not, say what it is. Change no colour table for it.
5. **The words.** The comment at the head of `geometry.js` on `places` (FX-49, FX-57, FX-77), the `does` of `space` and `places` where they say what a world colours, `docs/page/prototypes.md`, `docs/EFFECTS.md`, `docs/PROFILES.md` and the profile's `source` for `geometry`. Look for what each says of the colours below 0.8 and of `iris`. A guessed figure is called guessed.

## Done when

Blinks off (a copy of the draft with `closed` of `blinks` at `[[0, 0]]`), unless said. Lone stills are enough where no course is named: `tools/compare.mjs`, with files of different names, since it names its tiles by them.

1. **Every world shows.** At 0.7, second 13, versions 0 to 31, the hillside: for each version the name of its world. The mean difference over all pairs of versions is not lower than today's, and the least of the pairs is higher. In the trial, over versions 0 to 11 at 384 by 216, the mean went from 75.4 to 78.3 and the least from 39.5 to 51.4.
   A sheet of versions 0 to 11, before and after, for the hillside and for the room.
2. **A test for it,** drawing `geometry` alone and small: with `space` 1 and `places` 0, two seeds of different worlds draw a frame whose colours are their world's. The surest form: the uniforms or the frame equal those of `spaceOf` with that world, and not those with `rainbow`. Break: the old line.
3. **The top is untouched.** At 0.95 and at 1, versions 0 to 3, whole courses, one frame at each of 12, 15 and 18 s: equal to today's to the byte. The closed list by the button (`--shut 14`), at 0.7, 0.9 and 1, version 1, second 17: the same. In the trial lone stills of versions 1 and 4 at 0.95 and 1 were equal.
4. **The slider does more.** Versions 1, 4, 6, 9, 10 and 13, second 13, the hillside: the mean difference from 0.65 to 0.7, to 0.75 and to 0.8 is higher than today's in every step. In the trial version 1 went from 9.1, 10.1 and 9.1 to 15.9, 15.4 and 13.2, and version 4 from 5.9, 6.8 and 6.7 to 10.8, 9.4 and 8.9.
   The step from 0.8 to 0.85 is no longer the one where the colours change. It stays the largest, since places, beings and changes of look come in there.
   A sheet of 0.6 to 0.85 in steps of 0.05, versions 0, 1 and 3, before and after. No level looks weaker than the one below it.
5. **The climb.** The default course at 1 on `play:hillside`, 12 frames a second, second 4 to 9, versions 0, 1, 2 and 3, before and after: a sheet, and the largest mean difference between two frames next to each other. The opening grows without a step. Say from what second to what second it grows, before and after. Then version 2 with the blinks as the draft has them.
6. **An upright picture.** 390 by 844, version 3, at 0.65, 0.7 and 0.75. The opening's radius goes by the distance to the farthest corner, so it is wider than such a frame early: say at what level.
7. **The sound.** The profile's sound follows the level and not `iris`. Look whether anything in `sound` or in a `hears` names `iris`, `painted` or `space`, and say so. If nothing does, render nothing.
8. **At intensity 0** versions 0 to 3 give the input itself.
9. **The flash count** of `play:hillside`, second 3 to 9, at 12 frames a second, versions 0, 1 and 3, before and after. There is no limit to meet: count it and write it down.
10. **The tests that read the draft or `geometry` pass** in CI's browser, and the quick Python tests of `CLAUDE.md`. A test that held an old curve is changed to hold the new one, and named in the report. New tests pass on a machine six times slower.
11. **CI on your branch passed,** read by you on your head commit, after merging the session branch.

## Report

`docs/reports/FX-112.md`, as `.claude/agents/sn-builder.md` has it. What got worse, first. Pictures under `docs/reports/FX-112/`. Do not say whether anything is like the real thing.
