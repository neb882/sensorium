# PF-03: the ridges, the stars, the melting and the paint effect made lighter, with the same look

> **Status 2026-12-24:** written, not started.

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
one of them is worked out, `docs/reports/PF-03.md` and its folder,
`tools/count_reads.mjs` (only to give the test its figures).

May not touch: any profile, `web/app.js`, `web/lib/render.js`, any other effect, any Python.

## Do

One step a commit, in this order, and the counts of all three drafts written down after each.

1. **Let the card mix the four reads.** `web/lib/gpu.js` gives half-float textures (`rgba16f`) the card's own filter
   (`gl.LINEAR`), and `at()` in `surface-relief` becomes one `texture()` read at `(p + 0.5) / size`. `texelFetch` ignores the
   filter, so every other reader of such a texture is unchanged; say how you checked that no `texture()` call elsewhere read one.
   The working textures of `surface-relief` then become `rgba16f`. **The mean lightness and everything it sums stay `rgba32f`:** with
   every texture at half float the relief vanished from psilocybin and LSD altogether. Tried on 2026-12-23: LSD's relief went from
   839 reads to 467, each half as wide, and the picture differed by a mean of 0.02 of a level (0.07 for the room, the 99th
   percentile 1 level).
2. **`textured` at half size.** It is a slow map. Work it out on a copy half as wide and high and read it back with the filter.
   `surface-geometry` holds copies of the same shaders (`FIELD`, `BLUR`, `SLOPE`, `TEXTURED`, `GROUND`): put the ones that are still
   the same in `web/lib/textured.js` and use them from both, with no change of figures.
3. **Blurs in pairs.** A blur's taps are read two at a time between texels, through the filter. Its weights are worked out so that
   the sum is the one it was.
4. **A smaller field where the ridges are wide.** `FIELD_HEIGHT` is 360 rows for every draft. LSD's ridges need it: at 240 they lost
   their fineness. About 230 rows looked as crisp for psilocybin and about 190 for DMT. The height must not follow `size` smoothly:
   DMT's `size` runs from 0.02 to 0.03 over the slider, a new height is a new set of textures, and the pool in `web/lib/gpu.js` lets
   none go within a session. Choose from two or three fixed heights by the ridge's own width, with a gap between the figure that
   steps down and the one that steps up only if you find it flickers. Every length is already in parts of the height.
5. **The paint effect.** `texture-liquidation` reads its 64 points through the filter too, on a half-float copy in linear light. The
   Python is its reference and `web/tests/` compares the two: keep to the bound the test holds today. If it cannot be kept, stop at
   the best that keeps it and report the figure. Do not widen the bound.
6. **DMT's blurs.** `transformations` runs 28 blur passes at 462 reads. Do them in pairs as in step 3. FX-86 changed the DMT draft
   and its top places after the table above was made, so count DMT again before the first step.
7. **`melting`:** the four dearest passes are `enclosed`, `draw`, `thing` and `flat`. Take what the filter gives for nothing and
   leave the rest.

## Checks

| Check | Held by |
|---|---|
| At intensity 1 on `web/scenes/room.jpg`, 640 by 360: LSD at most 700 reads a pixel, psilocybin at most 850, DMT at most 850. Report what you reached, whether or not it is under. | `tools/count_reads.mjs` |
| A new test counts the reads of the three drafts and fails when one rises more than 10 percent above what you reached. It says in its first lines how to raise the figure when a change is worth it. | `web/tests/cost.test.mjs` |
| Where the field's height is unchanged (LSD), the new frame is within a mean of 0.5 of a level of the old one at 0.5 and 1, on the room, the hillside (`web/scenes/`) and the moss (`web/photo.png`). | a script in the report |
| Where it changes, sheets at full size, old beside new, on the same three pictures at 0.5 and 1, show ridges, eyes and stars as crisp and as strong as before. You look at each. The mean difference from the input is within 5 percent of what it was. | the report's pictures |
| Skies stay as clean as they are (the tests of FX-84 pass unchanged) and things still stick to the scene when the camera moves. | the effects' tests |
| Everything else in `web/tests` and `tests` passes. No test is loosened. | CI on the branch |

## Report

`docs/reports/PF-03.md`: the table above with a column after each step, the milliseconds before and after from the same tool with
`--time yes` (one process at a time), the sheets as JPEG under 400,000 bytes each, the memory in textures before and after, and what
you would do next to make it lighter still. No figure here says how fast a real card is: say so.
