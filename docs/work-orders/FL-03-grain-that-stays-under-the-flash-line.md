# FL-03: grain that stays under the flash line

> **Status 2026-12-02:** written; read by `sn-reader`, who found that narrowing the ranges does not hold; the
> design was then weighed by `sn-adviser` and chosen by the orchestrator, and the order was rewritten.

**Branch:** `fl-03-grain-under-the-line`, from `main`. **Worktree:** given in the brief. **For:** builder at
high effort: it changes how a picture is computed, and it is about flashing. **Budget:** one sitting. No download.

## Decides

Sizes of frames are given as width by height.

How `visual-noise` is held under the flash line at every setting a profile can give it.

**The fault.** The review of 2026-12-02 found that it is not, and the orchestrator checked it.
- A flat grey clip, 3 seconds at 24 frames a second, through `visual-noise` at `amount` 0.3, `size` 0.005 and
  `rate` 24, counted with `sensorium.flash.measure`. The worst block makes, for seeds 0 to 3:
  - on grey 128: 4.0, 3.5, 3.5 and 3.5 flashes a second;
  - on grey 204: 4.5, 4.5, 5.5 and 4.5.
- At 60 frames a second the reader of the first version measured 9.0 at `amount` 0.3. On a frame of 180 by 320
  it measured 4.5 even at `amount` 0.1, because the cell is a part of the height and a narrow frame's blocks are
  narrow.
- `tests/test_visual_noise.py` (around line 236) missed it. It divides the swings of 2 seconds by 2, an average,
  not the worst one-second window, for one seed, one grey and one size.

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
- `docs/EFFECTS.md`: the `visual-noise` row in "Effects that can flash", and its row in "What is built";
- `CLAUDE.md`, only the "What the tests prove" row for `tests/test_visual_noise.py`;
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
   - Read out at every pixel as now. `colour` mixes the grey stream and the colours' as now.
   - Everything else is unchanged: `time_step`, the seeds, the add in sRGB-encoded units, and the cut to 0 to 1.
   - `amount` 0 returns the frame. Repeatable as now.
3. **The ranges.** Keep them if every flash check below holds at their top. If `amount` 0.3 fails anywhere, take
   the largest of 0.25 and 0.2 that holds everywhere, and say which failed and by how much. Do not change `size`
   or `rate`. If 0.2 fails too, stop and report.
4. **Mend the claims.**
   - `MAX_SIZE`'s comment and the module's docstring say what is measured now, and say it once. Today the comment
     says "no block reaches three" and the docstring says it has not been measured.
   - The docstring says why the grain has no clumps, and that this holds by measurement, not by proof.
   - The `size` text says the width is a part of the fitted height.
   - `docs/EFFECTS.md`'s row for the grain in "Effects that can flash" gives the new figures.
5. **Frames under 320 by 180.** Measure 64 by 36, 160 by 90 and 213 by 120 too, at the top of the ranges, and
   give the figures. If they are over the line, say what `sensorium render` does with such a clip (it refuses it,
   `NAME.flashing`, status 3) and leave them.
6. **What the page needs.** Say it in the report: the change to its shader (nine hash reads a stream for the
   mean), the uniforms, and the page tests that read the grain's values.

## Checks

In `tests/test_visual_noise.py`:

- **The formula.** On a block of 64 by 64 cells (and its ring), the grain at each cell is `(v - m) / sqrt(8 / 9)`
  within 1e-12, against a plain loop in the test.
- **No clumps.** Over 4096 cells, the spread of `g` is 1 within 0.03. The spread of the mean of each 8 by 8
  block of cells is under 0.05; as it is now, it is about 0.125. Break: the old cell values must fail this.
- **The fitted cell.** At `size` 0.005, a frame 180 wide and 320 high gives a cell of 1 pixel, 1080 wide and 1920
  high a cell of 3, and 640 by 360 a cell of 2, as now.
- **The flash test counts the project's way.** It replaces the test at line 236, which averages.
  - It uses `flash.measure` on uint8 frames from `render`, or the effect's output put through the same rounding.
  - The clip lasts 3 seconds, at 24 and at 60 frames a second, with `rate` equal to the frame rate.
  - Everything is at the top of the ranges: `amount`, `size` 0.005, `colour` 0 and 1.
  - Greys are 0.1, 0.5 and 0.8 (sRGB-encoded), seeds 0 to 7.
  - Frames are 320 by 180, 640 by 360 and 180 by 320.
  - The worst block is at most 2.
  - Keep it under 20 seconds on one core. Counting the block means straight from the grain, as the adviser's
    harness in the report does, is allowed if it rounds as `render` does. Say which you used.
- **The photograph.** `docs/images/source.png` at 640 by 360, still, at the top of the ranges at 60 frames a
  second: the worst block is at most 2.
- **A break shows it.** Put the old cell values back (no mean taken away, and the cell from the height): the
  flash test and the clump test must fail. Run the break with `PYTHONDONTWRITEBYTECODE=1`.
- **Kept.** `amount` 0 returns the frame. The hash pins, the time steps and the seeds in the existing tests still
  pass, or are changed only where they read the cell values, and each change is said.
- `uv run pytest` passes. `noise.json`'s hashes are written again after looking at its frames, beside the old
  ones.
- `web/effects.json` is written again with the command, since the `size` text changes.

## Report

`docs/reports/FL-03.md`, with:
- the flash figures: each frame, frame rate, `colour` and grey, worst over the seeds;
- the figures under 320 by 180;
- a sheet, as a JPEG under 400,000 bytes, of the old and the new grain: on flat grey 0.5 and on the photograph,
  at `amount` 0.1 and 0.3, at full size and enlarged three times;
- the ranges, kept or narrowed, and why;
- what the page needs;
- each break, and what failed.
