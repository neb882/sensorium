# FL-03: grain that stays under the flash line

> **Status 2026-12-02:** written; read by `sn-reader`, who found that narrowing the ranges does not hold; the
> design was then weighed by `sn-adviser` and chosen by the orchestrator, and the order was rewritten, read
> again and mended.

**Branch:** `fl-03-grain-under-the-line`, from `main`. **Worktree:** given in the brief. **For:** builder at
high effort: it changes how a picture is computed, and it is about flashing. **Budget:** one sitting. No download.

## Decides

Sizes of frames are given as width by height.

How `visual-noise` is held under the flash line at every setting a profile can give it, on frames of 320 by 180
and over. Smaller frames hold too few cells in a block to be held this way (Do 5).

**The fault.** The review of 2026-12-02 found that it is not, and the orchestrator checked it.
- A flat grey clip of 640 by 360, 3 seconds at 24 frames a second, through `visual-noise` at `amount` 0.3, `size` 0.005 and
  `rate` 24, counted with `sensorium.flash.measure`. The worst block makes, for seeds 0 to 3:
  - on grey 128: 4.0, 3.5, 3.5 and 3.5 flashes a second;
  - on grey 204: 4.5, 4.5, 5.5 and 4.5.
- At 60 frames a second the reader of the first version measured 9.0 at `amount` 0.3. On a frame of 180 by 320
  it measured 4.5 even at `amount` 0.1, because the cell is a part of the height and a narrow frame's blocks are
  narrow.
- `tests/test_visual_noise.py` (around line 236) missed it. It divides the swings of 2 seconds by 2, an average,
  not the worst one-second window, for one seed, one grey and one size. It is lines 219 to 237.

**Why it flashes.** Each cell's value is drawn on its own, so neighbouring cells often lean the same way, and
clumps of them move a block's mean light. A new pattern each step moves it again. Narrowing `amount` would need
about 0.05 to hold at 60 frames a second (the adviser's figure). That is too faint to use.

**What was weighed.** The adviser (`sn-adviser`) measured five designs. The orchestrator measured two more and
looked at them enlarged.

| Design | Worst block, 60 fps, `amount` 0.3 | How it looks |
|---|---|---|
| As it is | 8.5 at 320 by 180, 11.5 at 535 by 301 | random grain, with clumps |
| A fixed set of three levels in each 3 by 3 unit (the adviser's choice, a proof that it cannot flash on flat colour) | 0.0 | a regular mesh on flat grey and short diagonal runs; it does not read as grain |
| Two levels in checker quads | 0.0 on flat colour, 4.0 on a one-pixel checkerboard | a checkerboard |
| Each cell less the cell beside it, below it and across (a 2 by 2 difference) | 1.0 | random, with a checker bias |
| **Each cell less the mean of the 3 by 3 cells round it (chosen)** | **1.5 (0.0 at `amount` 0.2)** | **random grain without the clumps** |

The orchestrator's figures for the chosen design come from the adviser's harness:
- the grain was added to flat greys 0.1, 0.5, 0.8 and 0.9, rounded to uint8 and counted as `flash` counts;
- frames were 320 by 180, 535 by 301, 180 by 320 and 640 by 360, with the fitted cell;
- `size` was 0.005, `rate` 60, at 60 frames a second, seeds 0 to 2 and `colour` 0.

They are measured, not proved. The pictures are in `out/fl03-advice/iid-dd-box.png` on the orchestrator's machine,
not in the repository.

## Files

May touch:
- `sensorium/effects/visual_noise.py` and `tests/test_visual_noise.py`;
- `tests/golden/noise.json`, after looking at the frames;
- `tests/profiles/noise.json` only if its values leave the ranges (Do 3);
- `web/effects.json`, by the command only;
- `docs/EFFECTS.md`: the `visual-noise` row in "What is built" (line 43) and in "Effects that can flash" (line
  171), and the words "(measured with the grain before FL-03)" after the grain's figures at lines 643 and 671,
  which are left as they are;
- `CLAUDE.md`, only a new "What the tests prove" row for `tests/test_visual_noise.py`, after the row for
  `tests/test_symmetrical_texture_repetition.py` (it has none today);
- new `docs/reports/FL-03.md`.

Not the page's files, and not `docs/images/effects.jpg`. The grain's tile in that grid changes, and the
orchestrator makes it again when this lands. The page's grain follows on this branch, ordered for the page lane,
before anything goes to `main`: `web/tests/ported.test.mjs` and `noise.test.mjs` fail between the two.

## Do

1. **The fitted cell.** `cell = max(1, round(size * span(height, width)))`, with `span` from
   `sensorium/effects/nystagmus.py` (import it, do not copy it). A frame of 16 by 9 or wider keeps its cell. A
   narrower frame gets a finer grain.
2. **Each cell less the mean round it.** For each stream `k` (the grey one and each colour's), as now:
   - `v(cx, cy) = grain_value(cx, cy, n, seed, k)`, unchanged. It is defined for any whole `cx` and `cy`,
     including -1 and one past the last cell, so the cells round the frame's edge need no padding.
   - `g(cx, cy) = (v(cx, cy) - m(cx, cy)) / sqrt(8 / 9)`, where `m` is the mean of `v` over the 3 by 3 cells
     centred on `(cx, cy)`, itself included. Dividing by `sqrt(8 / 9)` keeps the spread of `g` at 1, so `amount`
     keeps its meaning.
   - Put this in a module-level function, `grain_field(columns, rows, n, seed, k)`, which gives `g` for the cells
     0 to `columns - 1` and 0 to `rows - 1` as an array of `rows` by `columns`. Use whole-number arrays for the
     cells: `grain_hash` refuses a plain Python -1. The test and the page's port point at this function.
   - Read out at every pixel as now. `colour` mixes the grey stream and the colours' as now.
   - Everything else is unchanged: `time_step`, the seeds, the add in sRGB-encoded units, and the cut to 0 to 1.
   - `amount` 0 returns the frame. Repeatable as now.
3. **The ranges.** Keep them. The reader built the design in a copy and measured at most 2.0 at `amount` 0.3 on
   every frame of 320 by 180 and over. If a flash check below fails at `amount` 0.3, stop and report: do not
   narrow the ranges yourself.
4. **Mend the claims.**
   - `MAX_SIZE`'s comment and the module's docstring say what is measured now, and say it once. Today the comment
     says "no block reaches three" and the docstring says it has not been measured.
   - The docstring says why the grain has no clumps, and that this holds by measurement, not by proof.
   - The `size` text says the width is a part of the fitted height.
   - `docs/EFFECTS.md`'s row for the grain in "Effects that can flash" gives the new figures.
5. **Frames under 320 by 180.** They hold too few cells in a block. The reader measured, at the top of the
   ranges, 8 seeds, greys 0.1, 0.5 and 0.8:

   | Frame | 24 fps | 60 fps |
   |---|---|---|
   | 64 by 36 | 10.5 | 22.5 |
   | 160 by 90 | 6.0 | 9.5 |
   | 213 by 120 | 2.0 | 2.5 |
   | 267 by 150 | 1.0 | 1.0 |

   Measure them again with the built code and give your figures. Put them in `MAX_SIZE`'s comment, the docstring
   and the `docs/EFFECTS.md` row. Say there that `sensorium render` refuses a clip over the limit
   (`NAME.flashing`, status 3), so 64 by 36 and 160 by 90 are refused at these settings, and that 213 by 120 is
   under the limit and over this order's 2. Leave them.
6. **What the page needs.** Say it in the report: the change to its shader (nine hash reads a stream for the
   mean), the uniforms, and the page tests that read the grain's values.

## Checks

In `tests/test_visual_noise.py`:

- **The formula.** `grain_field(64, 64, n, seed, k)` is `(v - m) / sqrt(8 / 9)` at every cell within 1e-12,
  against a plain loop in the test that uses the test's own `plain_hash` (line 27) for `v`, including the ring of
  cells at -1 and 64.
- **No clumps.** Over 4096 cells, the spread of `g` is 1 within 0.03. The spread of the mean of each 8 by 8
  block of cells is under 0.07. The reader measured 0.045 (at most 0.052 over 20 seeds) for the new grain and
  0.105 to 0.140 for the old. Break: the old cell values must fail this.
- **Neighbours lean apart.** Over 4096 cells, the correlation of a cell with the next along a row and down a
  column is -1/6 within 0.03, and with the next across a diagonal -7/36 within 0.03. Cells two or more apart are
  within 0.1 of 0. This replaces the check that neighbouring cells are unrelated.
- **The fitted cell.** At `size` 0.005, a frame 180 wide and 320 high gives a cell of 1 pixel, 1080 wide and 1920
  high a cell of 3, and 640 by 360 a cell of 2, as now.
- **The flash test counts the project's way.** It replaces lines 219 to 237, which average.
  - Count the blocks straight from the grain. On a flat grey a pixel's value depends only on its cell, so weight
    each cell by the pixels it covers in each block, look it up in `flash`'s 8-bit tables after rounding as
    `render` does, and give the series to `flash`'s count. The reader found this gives the same worst block as
    `render` and `flash.measure` on four clips. Hold that: one clip, 320 by 180 at 24 a second, both ways.
  - The seed is the one the effect draws, `int(default_rng(s).integers(0, 2**31))`.
  - The clip lasts 3 seconds, with `rate` equal to the frame rate, `amount` 0.3 and `size` 0.005.
  - Greys 0.1, 0.5, 0.8 and 0.95, sRGB-encoded. Frames 320 by 180, 535 by 301 (about 70 cells a block) and 180
    by 320.
  - `colour` 0: seeds 0 to 3, at 24 and at 60 frames a second. `colour` 1: seeds 0 and 1, at 60 a second.
  - The worst block is at most 2.5. The reader measured 2.0 at grey 0.95 on 535 by 301, and 1.0 or less
    elsewhere.
  - It takes about 15 seconds on one core. Run the full matrix (8 seeds, both `colour` values at both rates)
    once and give it in the report.
- **The photograph.** `docs/images/source.png` (640 by 360) repeated as a clip of 3 seconds, through `render`
  and `flash.measure`, at `amount` 0.3, `size` 0.005, `rate` equal to the frame rate, `colour` 0 and 1, seed 0, at
  24 and 60 frames a second: the worst block is at most 2. The reader measured 0.0, against 5.5 for the old
  grain.
- **A break shows it.** Put the old cell values back (no mean taken away, and the cell from the height): the
  flash test and the clump test must fail. Run the break with `PYTHONDONTWRITEBYTECODE=1`.
- **Kept.** `amount` 0 returns the frame. The hash pins, the time steps, the seeds and the range tests pass
  unchanged.
- **Existing tests that change.** The reader ran the file against the new grain. Change these, and say each
  in the report:
  - `test_every_pixel_of_a_cell_has_the_same_grain_and_neighbouring_cells_are_unrelated`: give a `size` whose
    fitted cell is the one it meant, and replace its unrelated-neighbours part with "Neighbours lean apart";
  - `test_a_cell_cut_by_the_frame_edge_still_has_one_grain`,
    `test_the_same_size_gives_the_same_spread_at_twice_the_resolution_with_grains_twice_as_wide` and
    `test_a_grain_is_the_size_rounded_to_the_nearest_pixel`: work their sizes out from `span`, not the height;
  - `test_a_pixels_grain_is_the_formula_worked_in_plain_python` (three cases): its plain loop takes the 3 by 3
    mean away;
  - lines 212 to 217 (`_flashes_a_second`) and any import left unused go with the old flash test.
- `uv run pytest` passes. `noise.json`'s hashes are written again after looking at its frames. Give the old and
  the new hashes in the report.
- `web/effects.json` is written again with the command, since the `size` text changes.

## Report

`docs/reports/FL-03.md`, with:
- the flash figures of the full matrix: each frame, frame rate, `colour` and grey, worst over the 8 seeds;
- the figures under 320 by 180;
- a sheet, as a JPEG under 400,000 bytes, of the old and the new grain: on flat grey 0.5 and on the photograph,
  at `amount` 0.1 and 0.3, at full size and enlarged three times;
- the ranges, kept or narrowed, and why;
- what the page needs;
- each break, and what failed.
