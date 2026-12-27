# DR-27: LSD draws lines, not dots

> **Status 2026-12-27:** built in two rounds, reviewed and merged into the session branch. Not on `main`: it waits for the owner's yes. What came of both rounds is in `docs/reports/DR-27.md`. Every figure in it is guessed and nobody has rated it.

**Branch:** `dr-27`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session.

## What a visitor sees today

From about 0.6 of the slider up, LSD's tiles read as round. The red chair and the bed have polka dots, the blind has pale discs, and the hillside and the road have gravel. The owner's word of 2026-12-24 is that LSD's patterns are "very angular, electric, defined", and that psilocybin's are the round ones (`docs/PROGRESS.json`). In the corridor replication in `docs/REFERENCES.md` (LbTOX7l0t1M) the surfaces keep their colour, and other colour is "only in thin part-clear lines, pastel pink, green, gold and violet".

## The cause

Two patches in three have tiles of eight or twelve sides (`web/effects/surface-geometry.js`, `tileOf` and `laidAt`). Their lines leave each edge at 52 to 68 degrees, which makes a star so shallow that its middle is nearly a disc. The draft fills those middles with a light tone and what lies round them with a dark one (`tone` 0.9). So the eye reads the filled shapes and not the lines.

## What was tried

Three ways were drawn on four pictures at 0.75 and 1 in versions 0, 3 and 7: sharper stars, tilings with no tile over six sides, and lines in place of tones. Two agents who did not know which was which both put today's look last. This order takes the third way, since it is the nearest to the reference and leaves the surfaces their own colour.

`git apply docs/work-orders/DR-27/trial.patch` brings it (made at 5a84a7c). In it:

- The draft from 0.7 up has `tone` 0.3 (was 0.9), `edge` 1.8 (1.7), `line` 0.004 (0.0022) and `tint` 0.8 (0.375 to 0.45).
- With `lead`, the lines of eight- and twelve-sided tiles leave at 66 to 76 degrees. They run on over a crossing with no gap. They are lit on dark ground and pressed in on light ground, and they even out 0.6 of the grain they cross.
- Past `lead` 0.15 the tiles are 1.8 times as wide.

All of it hangs on `lead`, which is 0 up to 0.5. In the hillside and the room, version 0, the picture at 0.5 was the same file as today's.

## What to mend in it

1. **The seam.** `lead.test.mjs`, "the seam of a patch that changes its tiling is narrow", fails: 3.69 and 2.77 percent bare, where the mean has to be under 3. Today's code gives 2.6 and 2.1 by the test's own note. The wider tiles are the cause. Do not change the test.
2. **Rough ground.** On the moss, the hedge and the twigs the lines read in places as pale wire or cobweb laid on top. Make them sit in the ground: where it is rough, let a line take more of the colour and light of what it crosses. Let the colour give way first, and the light only as far as the `weakest` row below allows. The map that tells rough ground from plain (`TEXTURED_AT`) is read only in the pass that works out how strongly a figure may stand (`STAND`). The pass that draws the lines does not have it, and cannot work it out from what it is given. Handing it over costs about one read a pixel, and the row on reads has room for that and no more.
3. **Pale cloth between 0.55 and 0.75.** The tones go before the lines are strong, so the blind and the walls look weaker at 0.65 than at 0.5. Bring the lines in sooner. On the page `settle` lets `tone`, `line` and `tint` come later than the slider while `lead` goes with it, so look with `docs/work-orders/DR-19/look.mjs`, which does the same. `lines.mjs` does not.
4. **A net like cracked glaze.** On the pale wall at the left of the room clip (version 1 at 0.75, the first frames that `move.mjs` writes), and on the road of `web/scenes/dream/street.jpg` in version 3, the tiles read as crazy paving and not as stars. Find which tiling it is and give it angles at which its stars are pointed. A new angle hangs on `uLead`, as the trial's do, or the picture at 0.5 changes. If the cause is the drifting of the picture, which bends every line, say so and leave it.

Do nothing about the ridges, `drifting`, the fringes or the tiles in the sky of the street, which stand there today too. Add, move or remove no entry in the draft's list. [Every version's seeds come from the places in it.]

## Checks

`node docs/work-orders/DR-27/lines.mjs ROOT` prints the first two rows in about half a minute. It prints levels of light for `weakest`: divide by the same version's figure at 0.5. The figures are from one run each at 5a84a7c and with the trial, and the second reader's runs agree.

| Check | Today | Trial | Bound |
|---|---|---|---|
| `body` on grey and on pale cloth, versions 0, 2, 3, 7 at 0.75 and 1: how much of the pattern is filled shapes | 37 to 40, 39 to 42 | 20 to 24, 25 to 29 | at most 26 and 30 |
| `weakest`: the pattern in the weakest fifth of the picture, at each level against the same version at 0.5 | room 0.98 or more, hillside 0.95 or more | room 0.87 (version 2 at 0.65), hillside 0.905 (version 7 at 1) | at least 0.9 in both, and 0.95 is what to aim at. Report every figure under 0.95 |
| `docs/work-orders/DR-23/move.mjs` on the room clip at 0.75 and 1, versions 0 and 1: blocks that jump | mean 0.55 to 0.73, worst 5.1 to 5.9 | mean 0.51 to 0.60, worst 4.9 to 5.3 | no version worse than today by over 0.1 in the mean or 0.5 at worst |
| `look.mjs` at 0, 0.25 and 0.5 in versions 0 and 3, on the hillside, the room, the moss and `web/scenes/dream/street.jpg`, from your checkout and from a worktree of the commit you started at | | same file at 0.5 in the two tried | `cmp` finds every pair of files the same |
| `tools/count_reads.mjs` at 1, reads a pixel in all | 408.4 hillside, 411.3 room | 408.9 hillside, 411.7 room | at most 413.6 in both, which is what `cost.test.mjs` allows in the room |

The clip for `move.mjs` is the National Park Service's room (`docs/reports/look-room.md` has its address). It is not committed, and no frame of it is.

**Tests.** Add to `web/tests/surface-geometry.test.mjs`:

- with the LSD draft's values at 1, `body` on grey and on pale cloth stays under its bound. Measure it as `lines.mjs` does: 640 by 360, the page's seeds and `shared`, versions 0, 2, 3 and 7. The file's own `draw` has another size and seed, and the bound says nothing there. It has to fail with `tone` put back to 0.9. Try it with the angles put back too, and report what it does: nobody has;
- on rough ground a line keeps more of the ground's own colour than on plain cloth. Draw at `texture` 0 a green noise ground and a flat green cloth of the same mean colour, each with `tint` 0 and with 0.8. The pixels that differ between the two are the lines. Their colour turns less from the ground's own on the rough one, by a ratio that you set between what you measure with your change and with it undone. State all three figures.

These pass before you push: `surface-geometry`, `lead`, `pale-walls`, `settle`, `seeing`, `relief-slide`, `relief-slide-large`, `surface-relief`, `cost` and every other file that `grep -l "surface-geometry\|'lsd'\|lsd-draft" web/tests/*.test.mjs tests/*.py` names. The second reader ran 15 of these browser files with the trial, and only the seam test failed. Not run: `surface-relief`, `relief-slide`, `relief-slide-large` and the longer files about other parts of the page that name the draft. A test that no longer fits the look is not changed: say which and why, and stop there.

**By eye.** Draw with `docs/work-orders/DR-19/look.mjs` at 960 wide, second 10, versions 0, 3 and 7: the four pictures at 0.6, 0.75 and 1. Lay today's look beside yours, and open every sheet at full size. No shape may be seen first as a dot, a disc or gravel. Each surface keeps its own colour between the lines. Then watch 3 seconds of the room clip at 1 frame by frame: nothing comes or goes at once.

## What to hand in

- The code, the draft (a dated sentence in the entry's `source`), the tests.
- The head comment of `surface-geometry.js`, its part in `docs/EFFECTS.md`, its row in `docs/page/prototypes.md` and the `does` texts, true to what is drawn. `npm test` runs a check on the text the page shows; `uv run sensorium effects` does not know this effect, which only the page draws.
- `docs/reports/DR-27.md`: the table above with your figures, what was tried and dropped, and what is still not good. Two sheets at most, each under 400,000 bytes: before and after at 0.75 and at 1, from the repository's own pictures.
- This order's status line. Not `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.

The rating sets, the substance buttons and the README's pictures are made again by the main session when this is merged.

## Second round

Two reviewers read and watched `dr-27` at d54fc1c. In motion the lines stay whole and on their surfaces, from 270 to 1080 rows. They come in with no jump, and the flash count is as before. Nothing is changed at 0.15 of `lead` or under. The answer to your question is yes: both of those mends get a test. Merge the session branch into yours first.

1. **The pattern has to grow to the top.** By the ridges and the tiles together it is strongest at 0.6 and weaker from 0.65 to 1. The decision of 2026-12-04 forbids that, and `tests/test_profile.py` cannot see an effect that only the page draws. `DR-27/second-round.patch` is on your code and mends it: the groove is 1.2 times as strong past `TURNS`, and `edge` climbs from 1.4 at 0.5 to 1.5 at 0.6 and 2 at 0.7. Looked at from stills on the four pictures, in a slightly stronger version: the lines stay in the moss and on the road.
2. **`lines.mjs` was wrong and is mended.** It did not hand the tiles the untouched picture, as the page does. It also prints `all` now, the mean strength of the two patterns. The first round's `weakest` figures for the room move by up to 1.1 levels. Put the new ones in the report.

   | `all`, mean of four versions, at 0.5, 0.6, 0.65, 0.7, 0.75, 0.85, 1 | Before DR-27 | At d54fc1c | With the patch |
   |---|---|---|---|
   | room | 15.5 17.4 17.3 18.2 18.4 18.9 19.7 | 15.5 18.7 17.5 16.5 16.6 17.0 17.6 | 15.5 17.8 18.0 18.2 18.4 18.8 19.5 |
   | hillside | 11.4 12.7 12.9 13.3 13.4 13.5 13.8 | 11.4 13.9 13.1 12.4 12.5 12.6 12.8 | 11.4 13.2 13.5 13.7 13.8 13.9 14.2 |
   | pale cloth | 15.7 17.7 16.7 18.1 18.5 19.3 20.7 | 15.7 18.0 16.0 14.9 15.1 15.6 16.5 | 15.7 17.2 16.3 16.3 16.5 17.0 18.0 |

   Bounds: on the room and the hillside no level from 0.65 up is under 0.6's. On pale cloth 1 is not under 0.6, and no level between is under 0.93 of it.
3. **`move.mjs` at 1.** It counts blocks that change by over 10 levels, so stronger lines raise the count with no more movement. With the patch versions 0 and 1 give 0.77 and 0.73, worst 6.1 and 5.7. Today's page gives 0.64 and 0.73, worst 5.3 and 5.9. The bound at 1 is now 0.85 and 6.5. At 0.75 it stands as it was.
4. **Tests,** in `web/tests/surface-geometry.test.mjs`. Each has to fail without what it guards: try it, restore the file, and give the figures.
   - The stars' angles, and pale cloth at 0.65 against 0.5: `DR-27/second-round-tests.txt` has both as the reviewer ran them on d54fc1c. The first gave 0.500, 0.407 and 0.407 as built, 0.788 with the hexagons' old angles, 0.615 and 0.616 with the others'. The second gave 1.016 times as built and 0.982 with the lines whole at 0.7. Both pass with the patch too, and the second fails there with `amount` and `texture` whole at 0.7. Give its new figures: `edge` is whole at 0.7 in the patch itself, so its margin has moved.
   - The draft's `line` and `tint` at 0.58 equal those at 1. The second test cannot see them.
   - The pattern grows to the top: on the room picture `all` at 1 is not under `all` at 0.6. It has to fail at d54fc1c's values.
   - The tiles past `TURNS` are 1.8 times as wide (read `l.tile` at `lead` 0.1 and 1), and at `tone` 0 and `tint` 0 the lines make dark cloth lighter and pale cloth darker in the mean.
   - Lines that run unbroken over a crossing, and the evening-out of the grain, are looked at only. Say so in the test file's head, where it says what is not tested.
5. **Words.** `lift` has its own large pattern, and its lines switch at 0.15 too, at once. No draft sets it: say so in its `does` text and take "none is seen to switch" back for it. In the head comment, "No figure stands across the front" is no longer so past `TURNS`: a figure comes nearer to the front and the front cuts its rim. The same half sentence goes into `docs/EFFECTS.md` and `docs/page/prototypes.md`.
6. Draw the two sheets again, run the checks and the test files above again, and bring the report up to date. State what the first round said and what changed.

Left alone here: the lines stand double while the camera pans. The page mixes the drifted picture with the one before it. That is DR-28.
