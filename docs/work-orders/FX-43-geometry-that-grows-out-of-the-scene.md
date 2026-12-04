# FX-43: geometry that grows out of the scene, in small cells, one cell at a time

> **Status 2026-12-04:** done. Three rounds. Round 3 (1bfe61c, branch `fx-43b`, CI green) took away the box the owner found at about 0.65 to 0.7 and is merged into the session branch at 8f7c4df. Round 2 (3c6f111) passed the look check and CI (ab86308), and the branch is merged into the session branch at 9695210. Round 2 asked for the white field at bloom's own pace, the scene's texture inside the cells (`takeover` 0 until 0.8) and cells over the textured middle (`edge` 0.5 at 0.8).
> **2026-12-04:** written by the main session for DR-09, step 3 (`docs/PLAN.md`), and read by a reader before it went
> out. For a builder.

**Branch:** `fx-43`, from `ccr-3336c323-o8d9o0`.

**Why.** The DMT draft's middle stage, 0.6 to 0.85, is "geometry grows in from the frame's edges, lit by the scene"
(`docs/work-orders/DR-05-dmt-rebuilt-on-its-arc.md`). As drawn, at 0.75 it is a honeycomb of large glowing panes laid over
the sky like a sheet of glass. Its white field then fades in as an even wash. Read `docs/REFERENCES.md`, the table of
the four levels (the rows for levels 3 and 4), before anything else. It shows the geometry at this stage two ways:

- On the surfaces, eyes open: many local centres, 0.04 to 0.10 of the height on brick, 0.06 to 0.15 in cloud. It is
  fixed to the surfaces, which stay readable, 60 to 80 percent solid, everywhere that is textured. The draft's mirrored
  rosettes (`symmetrical-texture-repetition`) now carry this, since 940bafe.
- From the edges: honeycomb cells 0.03 to 0.05 of the height early, fixed to the screen. It begins at the edges, is 35
  percent solid rising to 95 to 100, and closes in over 7 seconds.

`geometry` cannot draw the second. Its cells are log-polar about the centre, so they grow towards the frame's edges.
With `folds` at its top (16) a cell at the top edge is still about 0.2 of the height, four times the reference's.
`folds` is also the wheel's count of pods, and a steady parameter.

## Do

All of it in `web/effects/geometry.js`, a page prototype. Every new parameter leaves the picture as it was at 0, and
none of them is a `strength`.

1. **A flat honeycomb** (`fine`, 0 to 1, and `cell`, 0.02 to 0.2).
   - At `fine` 1 the honeycomb family's cells are all one size on the screen. They do not grow towards the edges.
   - `cell` is the distance between the centres of two neighbouring cells, as a part of the frame's height.
   - Size the flat lattice about the centre (`x`, `y`), so that a cell keeps its place in the lattice as `cell` changes.
   - Draw it with a new function that returns the pattern's light and the cell's centre and place. Leave `honeycomb()` as
     it is, so that nothing moves at `fine` 0.
   - `fine` replaces the honeycomb family only. Where `form` is between families, the others stay log-polar. Between
     `fine` 0 and 1, mix the two honeycombs' light, not their coordinates.
2. **Cells come one at a time** (`rooted`, 0 to 1). While `fine` is above 0, a flat cell is drawn or not as a whole:
   - Each cell gets a threshold, even between 0 and 1, from the seed and its place (the page's hash, never `Math.random`).
   - Read at the cell's centre: the edge mask, `amount`, and the scene's fine detail. Fine detail is the mean of
     |scene luminance minus coarse luminance| (the coarse light the shader already reads) over a few points in the cell,
     times a fixed gain. Choose the gain so that it reads about 1 on the forest clip's bark and near 0 on its flat sky,
     and give the figure in the report.
   - The cell's threshold is lowered by `rooted` times the fine detail (held to 1).
   - The cell grows as `amount` times the mask passes its threshold. It grows from its middle to its rim over 0.1 of that
     product.
   - A cell's share is its growth, from 0 to 1. An absent cell is the scene exactly, with no `takeover` darkening.
   - The pixel's share is `amount` times the mask, mixed towards the cell's share by `fine`.
   At `rooted` 1 the cells come first over bark, branches and the edges of clouds, and last over flat sky.
3. **The white field fills cell by cell** (`piecemeal`, 0 to 1).
   - At `piecemeal` 1 each cell turns white as `bloom` passes the cell's own threshold, over 0.1 of `bloom`, in place of
     the even wash. Use the cells the frame shows at that `fine`.
   - In the flat cells, put the field's yellow at each cell's centre, using the distance to the centre in place of
     `toWhole`. Read the hue and the film from the cell's place.
   - `bloom` 0 and 1 draw what they draw today.
4. **The DMT draft** (`web/profiles/dmt-draft.json`). Keep 940bafe's figures: the recursion from 0.76, the rosettes 0.65
   solid at 0.75, and the honeycomb 0.35 solid at 0.75 with glow 0.7. Add these:
   - `fine` 1 from 0.6, falling to 0 between about 0.84 and 0.9 as `form` rises and the white field fills;
   - `cell` about 0.04 at 0.62, growing to about 0.08 by 0.84;
   - `rooted` about 0.8, and `piecemeal` 1.
   The drafts' rule is that no strength comes down over the top half of the slider. `tests/test_profile.py` holds it,
   but it passes over a prototype's parameters, so keep `amount` and `bloom` rising from 0.5 to 1 by hand.
5. **Flashing.** Cells appearing in a come-up may count as flashes. That is allowed: flashing is warned of, not
   capped, and no test holds it (`CLAUDE.md`). Measure and report the count `tools/page_clip.mjs` prints (the profile
   as made). Reduced flashing is not counted here.

## Files

- `web/effects/geometry.js`, `web/profiles/dmt-draft.json`
- `web/tests/geometry.test.mjs`, `web/tests/draft-dmt.test.mjs`
- `web/README.md`, the `geometry` rows of `docs/EFFECTS.md`, the rows of `docs/TESTS.md`
- `docs/reports/FX-43.md` with `docs/reports/FX-43/`

## Checks

Page tests only, sized to what a person would see. On the tests' 256 by 192 pictures, use `cell` 0.1 or more: below
about 10 pixels the shader fades cells to their mean.

- With `fine`, `rooted` and `piecemeal` at 0, the picture is today's, pixel for pixel, in each form. Use the test
  "geometry with wheel and face at 0 draws the pixels it drew before FX-42" in `web/tests/draft-dmt.test.mjs` as the
  pattern.
- At `fine` 1, the cells near the frame's edge and near the middle are the same size, within a tenth. Measure the
  spacing of the lines' crossings along a row.
- At `fine` 1 and `amount` 0.4, most cells are either fully drawn or absent, not all drawn at part strength.
- At `rooted` 1 and `amount` 0.3, a picture with fine noise in 2-pixel blocks on its left half and flat grey of the
  same mean on its right half shows at least twice as many cells on the left. The noise must be finer than the coarse
  light's blur, or the fine detail reads near 0. Make the picture in the test.
- At `piecemeal` 1 and `bloom` 0.5, most cells are either white or not.
- The same seed and time give the same pixels twice. Another seed changes which cells come first.
- CI passes on your head.

For the look check, in `docs/reports/FX-43/`, on the forest clip below, each a JPEG under 400,000 bytes:

- One strip of the DMT draft at 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9 and 1. Draw each with `--start 8 --seconds 1
  --height 360 --frames DIR` and take frame 15.
- One strip of 17 frames, 4 a second, from 0 to 4 seconds, of `--start 8 --seconds 4.25 --rise 4 --intensity 0.85`,
  so that the last frame is at 0.85.

The forest clip is CC0: <https://archive.org/details/postfire15years>. It is a drone flight over a burnt hillside with
dead trunks and no people. Fetch it into `out/` (ignored by git) and commit no part of it. Draw a 20-second clip with
`tools/page_clip.mjs` (`--height 540`, `--rise 16`) and do not commit it. Give its flash count and its loudness figures
in the report, with the command that made it.

Say in the report what each strip shows. Do not say whether it is plausible.
