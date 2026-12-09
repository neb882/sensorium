# FX-75: the pages, eddies and rosettes turn and zoom with the scene

> **Status 2026-12-09:** written by the main session at 02:53, the second half of step 3 of the owner's picks of
> 2026-12-06 (`docs/PLAN.md`; FX-72 was the first). For its reader. For a builder. Page only. One round and a look. A short
> report with its sheet: `docs/reports/FX-75.md`.

**Branch:** `fx-75`, from the commit this order is on.

## Why

FX-72 made the session's follow read a turn and a zoom as well as a shift (`web/lib/follow.js`: `info.moved` is
{ x, y, turn, zoom }, one map about the frame's middle since the run's first frame), and `apparitions` carries each thing's
place, size and lean by it (`carry` and `carried`, `web/lib/follow.js` lines 545 to 575). Three effects that stick to the
scene still take only the shift:

- `projections` (`web/effects/projections.js`, `drawnRect`, about line 870) moves each kept rectangle by the shift since it
  was placed. When the camera turns or zooms, a page stays level and keeps its size while its wall turns or grows.
- `drifting` (`web/effects/drifting.js`, `flowAt(point - uMoved)`, about line 103, set at about line 278) reads its eddies
  at the pixel less the shift.
- `symmetrical-texture-repetition` (`web/effects/symmetrical-texture-repetition.js`, lines 143 and 155, set at about line
  223) finds its cell at the pixel less the shift and puts the folded read back by adding it.

So on a turn or a zoom the pages slide on their wall and the eddies and rosettes swim. `environmental-patterning` is left as
it is: its ridges are level lines of the picture's own lightness and move with it already.

## Steps

1. **`projections`.** Each kept item is carried as `apparitions` carries a thing: its middle by `carry`, its size by the
   zoom and its lean by the turn, from the total when it was placed to the total now (`carried`). How a turned page is
   drawn is the builder's: today a page is an upright rectangle. The test getter `places` gives each item's carried middle,
   size and lean.
2. **`drifting`.** The flow is read at the scene's point: the pixel taken back through the inverse of the total's map, in
   the pass that draws and in the pass that finds the longest stroke. A stroke's direction is turned by the total's turn
   and its length scaled by the zoom, so that a stroke on a wall turns with the wall (guessed). `reach`'s edge weight, the
   carry and the reads stay on the screen, as in FX-55.
3. **`symmetrical-texture-repetition`.** The cell and its centre are found at the scene's point (the inverse map) and the
   folded read is put back by the forward map; the cell's size on the screen is scaled by the zoom. The gate, `outward` and
   the mirroring at the frame's edges stay on the screen, as in FX-55.
4. **A pan draws as today.** Where the total's turn is 0 and its zoom 1 the three draw what they draw today, byte for
   byte: keep a copy of today's three modules as test files (as FX-73 kept `geometry-colours-before.mjs`) and compare 24
   frames of a run moving by (2, 1) a frame, for each effect alone. Every test in `stick.test.mjs` and
   `projections.test.mjs` passes with no figure changed.
5. **The new checks**, on runs made with `window.forestWindows.turnedAt` (`web/tests/followtools.mjs`), 24 frames a second,
   each frame's map known: a turn from 0 to 10 degrees over 20 frames, and a zoom from 1 to 1.15 over 20 frames. The truth
   is the run's own map, not the follow's answer.
   - (a) `projections` alone, a profile that shows the first panel plainly: on each run, frame 20's first page has its
     middle within 3 pixels of where the run's map carries the middle it was placed at, its width and height within 3
     percent of the zoom times what they were, and its lean within 1 degree of what it was plus the turn.
   - (b) `drifting` alone and `symmetrical-texture-repetition` alone, the profiles of `stick.test.mjs`: on each run, frame
     20's change (output less input), taken back through the run's map, correlates with frame 0's over the middle half of
     the frame at 0.85 or more; the same window drawn as the first frame of a new run correlates at 0.6 or less. Give every
     figure. 0.85 is guessed, under the pan's 0.9, for the loss of a resampled picture: if a run cannot reach it, report
     the figures and the reason and do not lower it.
   - (c) Intensity 0 is the input unchanged on the turning run, for a profile of the three; a redraw gives the frame
     before's pixels; two runs of the same frames give the same pixels.
   - Each check must fail with its part taken out (the effect's turn and zoom ignored, its shift kept): make each break
     and say what it read.
6. **The time to draw.** The median of 30 draws of `drifting` alone and of `symmetrical-texture-repetition` alone at 960
   by 540 on a turning run: at most 1.1 times today's module's, the two taking turns in one page.
7. **The look.** A sheet: the deliriant draft (`projections`) and the psilocybin draft (`drifting` and symmetry) at
   intensity 1, frames 0, 10 and 20 of the turning run and frame 20 of the zoom run, today's module above and the new
   below. Under 400,000 bytes. Say whether a page reads as lying on its wall as the wall turns.
8. **The documents.** `web/README.md`: the rows of the three effects and "Effects that stick to the scene"; `docs/TESTS.md`:
   the rows of the test files changed.

## Done when

- The checks of steps 4 and 5 pass and their breaks fail them; the figures of step 5 (b) and step 6 are in the report.
- The sheet is committed and named in the report.
- The branch's CI passes on its last commit, or fails only in a test the report names as outside this order's files,
  with its job and line.
