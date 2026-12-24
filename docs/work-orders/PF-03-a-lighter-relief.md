# PF-03: the ridges, the stars, the melting and the paint effect made lighter, with the same look

> **Status 2026-12-24:** built and merged into the session branch. A second round is with the builder. What it measured is in `docs/reports/`.

**Branch:** `pf-03`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four
hours. Stop and report when the targets are met or the time is out.

## Decides

Psilocybin, LSD and DMT are too heavy for a laptop or a phone. Replies 056 and 057 (`docs/exchange/`, 2026-12-08) measured 4.6 to
7.3 frames a second for them at 1280 wide on a laptop-class graphics chip, and that was before `surface-relief`, `surface-geometry`
and `melting` were built. The owner reported the same day that a playing video lags far behind on their own device
(`docs/history/LOG-to-2026-12-12.md`, 00:12).

What a frame costs is counted in texture reads for each pixel, which is exact and the same on every machine. Run
`node tools/count_reads.mjs web/scenes/room.jpg --profile web/profiles/NAME-draft.json`. On 2026-12-24, at intensity 1 and 640 by
360:

| Draft | In all | Of it |
|---|---|---|
| LSD | 1420 | `surface-relief` 948, `surface-geometry` 348 |
| Psilocybin | 1994 | `surface-relief` 1230, `melting` 358, `texture-liquidation` 260 |
| DMT (before FX-86) | 1914 | `surface-relief` 1242, `transformations` 544 |

Where the reads go: in `surface-relief`, `across` and `along` mix four `texelFetch` reads by hand for every sample (565 reads for
LSD, 845 for psilocybin); `textured` reads 163 and the blurs 96. `surface-geometry` works out the same `textured` map again (163)
with its own blurs (122). In `texture-liquidation` every one of 64 points is four reads through `sampleMirrored`.

## Files

May touch: `web/effects/surface-relief.js`, `web/effects/surface-geometry.js`, `web/effects/melting.js`,
`web/effects/texture-liquidation.js`, `web/effects/transformations.js`, `web/lib/gpu.js`, `web/lib/warp-glsl.js`, new
files `web/lib/textured.js` and `web/tests/cost.test.mjs`, the test files of the effects above, `docs/EFFECTS.md` where it says how
one of them is worked out, `docs/page/prototypes.md` (its row for `surface-relief` gives the field's height), `docs/reports/PF-03.md`
and its folder, `tools/count_reads.mjs` (only to give the test its figures).

May not touch: any profile, `web/app.js`, `web/lib/render.js`, any other effect, any Python.

## Do

One step a commit, in this order, and the counts of all three drafts written down after each. Write `texture()` for a read through
the filter, never `textureLod` or `textureGather`: the tool counts `texture` and `texelFetch` alone.

1. **Let the card mix the four reads.** `web/lib/gpu.js` gives half-float textures (`rgba16f`) the card's own filter
   (`gl.LINEAR`), and `at()` in `surface-relief` becomes one `texture()` read at `(p + 0.5) / size`. `texelFetch` ignores the
   filter, and no shader under `web/` calls `texture()` today, so nothing else changes. The working textures of `surface-relief` then
   become `rgba16f`, but for two:
   - `eyes` stays `rgba32f`. It holds places in pixels, which a half float keeps only to half a pixel above 512, so eyes would shake.
   - `slope` and the raw slopes blurred into it hold squares near a millionth, which a half float keeps coarsely. Keep them at
     `rgba32f` unless you can show that the ridges' run on a smooth wall is the same at half.

   The mean lightness is worked out in `web/lib/adapt.js` in textures of its own, and stays as it is.
   Tried on 2026-12-23 with every working texture at half float, on the draft as it was before DR-17: LSD's relief went from 839 reads
   to 467, each half as wide, and the picture differed by a mean of 0.02 of a level (0.07 for the room, the 99th percentile 1 level).
2. **The stars the same way.** `surface-geometry`'s working textures are `rgba32f` too. Make them `rgba16f` by the same rules, or no
   read of its own can go through the filter. `FIELD`, `BLUR`, `SLOPE`, `TEXTURED` and `SCENE_GLSL` are the same text in both
   files; `GROUND` is not. Put the five in `web/lib/textured.js` and use them from both. A test of `surface-relief` rewrites the text
   `const REACH = N;` in that file, so that line stays.
3. **`textured` at half size, in both effects.** It is a slow map. Its shader runs over a target of `ceil(w / 2)` by `ceil(h / 2)`: each
   of its pixels stands for the middle of two by two of the field's, reads the field and the blurred field at their full size as now,
   and keeps its step in the field's pixels. Every reader of it (they use `texelFetch` at the field's own index today) reads it through
   the filter, at half the field's place. Check a field of odd width.
4. **Blurs in pairs.** A blur's taps are read two at a time between texels, through the filter, with weights worked out so that the sum
   is the one it was. Only a blur whose source is `rgba16f` and whose taps stand one pixel apart: the stars' grain blur strides
   three pixels and stays.
5. **A smaller field where the ridges are wide.** `FIELD_HEIGHT` is 360 rows for every draft. LSD's ridges need it: at 240 they lost
   their fineness. About 230 rows looked as crisp for psilocybin and about 190 for DMT. The height must not follow `size` smoothly:
   DMT's `size` runs from 0.02 to 0.03 over the slider, a new height is a new set of textures, and the pool in `web/lib/gpu.js` lets
   none go within a session. Choose from two or three fixed heights by the ridge's own width. Every length is already in parts of
   the height. The tests of `surface-relief` draw at 480 by 270 with `size` 0.03, so this step changes their field: they pass as
   they are, or the step takes a taller field. No bound in them moves.
6. **The paint effect.** `texture-liquidation` reads its 64 points through the filter too, on a half-float copy in linear light. The
   Python is its reference, and `web/tests/texture-liquidation.test.mjs` holds the page to it within 2 levels at most and a mean
   under 0.5. Keep to that. If it cannot be kept, stop at the best that keeps it and report the figure.
7. **DMT's blurs.** `transformations` runs 28 blur passes at 462 reads, through `blurPass` of `visual-acuity-suppression.js`, which other
   effects share: leave that one alone and write a paired blur of `transformations`' own. The textures it blurs become `rgba16f`. A pass
   that reads the effect's `input` cannot pair, since the picture between effects is `rgba32f`; leave it, or copy the input once if
   that is cheaper. FX-86 changed the DMT draft after the table above was made, so count DMT again before the first step.
8. **`melting`:** only its last pass, `draw` (75 reads), gains from the filter, and only if the textures of shape, clocks and cut it
   reads become `rgba16f`. Its other passes read single points or weigh by colour: leave them.

## Checks

| Check | Held by |
|---|---|
| At intensity 1 on `web/scenes/room.jpg`, 640 by 360: LSD at most 750 reads a pixel, psilocybin at most 900, DMT at most 850. By estimate LSD reaches about 700, and psilocybin needs step 5. Report what you reached, whether or not it is under. | `tools/count_reads.mjs` |
| A new test counts the reads of the three drafts and fails when one rises more than 10 percent above what you reached. It says in its first lines how to raise the figure when a change is worth it. | `web/tests/cost.test.mjs` |
| Where the field's height is unchanged (LSD), the new frame is within a mean of 0.5 of a level of the old one at 0.5 and 1, on the room, the hillside (`web/scenes/`) and the moss (`web/photo.png`). | a script in the report |
| Where it changes, sheets at full size, old beside new, on the same three pictures at 0.5 and 1, show ridges, eyes and stars as crisp and as strong as before. You look at each. The mean difference from the input is within 5 percent of what it was. | the report's pictures |
| Skies stay as clean as they are (the tests of FX-84 pass unchanged) and things still stick to the scene when the camera moves. | the effects' tests |
| Everything else in `web/tests` and `tests` passes. No test is loosened. | CI on the branch |

## Report

`docs/reports/PF-03.md`: the table above with a column after each step, the milliseconds before and after from the same tool with
`--time yes` (one process at a time), the sheets as JPEG under 400,000 bytes each, the memory in textures before and after (from a run with `--time yes`; a counting run holds more), and what
you would do next to make it lighter still. No figure here says how fast a real card is: say so.
