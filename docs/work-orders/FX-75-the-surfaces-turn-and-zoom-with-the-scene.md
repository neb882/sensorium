# FX-75: the pages, eddies and rosettes turn and zoom with the scene

> **Status 2026-12-09:** written by the main session at 02:53, the second half of step 3 of the owner's picks of
> 2026-12-06 (`docs/PLAN.md`; FX-72 was the first); read by `sn-reader`, which built the shader changes in a scratch copy
> and measured them, and rewritten at 03:00 from its findings (a pan compared with the follow's answer fed by hand, the
> flow turned as one vector, a page's turn named `turn`, the harness and the timing named). For a builder. Page only. One
> round and a look. A short report with its sheet: `docs/reports/FX-75.md`. Builder started at 03:01 from c54288e, on `fx-75`. Built (report `docs/reports/FX-75.md`, CI 48219888846 passed on 85abb2a); its sheet looked at by the main session and merged into the session branch at 03:42.

**Branch:** `fx-75`, from the commit this order is on.

## Why

FX-72 made the session's follow read a turn and a zoom as well as a shift (`web/lib/follow.js`: `info.moved` is
{ x, y, turn, zoom }, one map about the frame's middle (width / 2, height / 2) since the run's first frame), and
`apparitions` carries each thing's place, size and turn by it (`carry` and `carried`, `web/lib/follow.js` lines 549 to 571).
Three effects that stick to the scene still take only the shift:

- `projections` (`web/effects/projections.js`, `drawnRect`, line 870) moves each kept rectangle by the shift since it was
  placed. When the camera turns or zooms, a page stays level and keeps its size while its wall turns or grows.
- `drifting` (`web/effects/drifting.js`, `flowAt(point - uMoved)`, line 103, set at line 278) reads its eddies at the pixel
  less the shift.
- `symmetrical-texture-repetition` (`web/effects/symmetrical-texture-repetition.js`, lines 143 and 155, set at line 223)
  finds its cell at the pixel less the shift and puts the folded read back by adding it.

So on a turn or a zoom the pages slide on their wall and the eddies and rosettes swim. `environmental-patterning` is left as
it is: its ridges are level lines of the picture's own lightness and move with it already.

The reader measured the follow on the runs of step 5: on a turn of 0 to 10 degrees over 20 frames its turn is within 0.005
degree, its zoom within 5e-5 and its shift within 0.04 pixel; on a zoom of 1 to 1.15 its zoom is within 0.0002. On a pan of
(2, 1) a frame it is not exactly 0 and 1: the turn runs from -1.1e-4 to 3e-5 radians and the zoom from 0.99977 to 1.00003.

## Steps

1. **`projections`.** Each kept item is carried as `apparitions` carries a thing: its middle by `carry`, its size by the
   zoom and its turn by the turn, from the total when it was placed to the total now (`carried`). In `places`, `x0` to
   `y1` stay an upright rectangle: the one the item was placed with, about the carried middle, its width and height times
   the carried zoom. A new field `turn` (radians, clockwise on the screen, as `carried` gives it) says how far the page is
   turned. The page's keystone (`lean`, `leanOf`, `leaningQuad`) is built on that upright rectangle as today, and the quad
   is then turned by `turn` about the carried middle. A page "wholly outside the frame" (about lines 909 and 921) and the
   places already `taken` (about line 913) use the turned quad's bounding box. The shader already draws any quad
   (`squareToQuad`, `invert3`).
2. **`drifting`.** The flow is read at the scene's point: the pixel taken back through the inverse of the total's map, in
   the pass that draws and in the pass that finds the longest stroke. The flow vector that comes back (one value, used
   for both the carry and the stroke, lines 165 to 167 and 122) is turned by the total's turn and scaled by its zoom, so
   that an eddy on a wall turns and grows with the wall. `reach`'s edge weight and the reads of the picture stay on the
   screen, as in FX-55.
3. **`symmetrical-texture-repetition`.** The cell and its centre are found at the scene's point (the inverse map; this
   already makes a cell larger on the screen as the scene zooms in, so `uScale` is not scaled again) and the folded read
   is put back by the forward map. The gate, `outward` and the mirroring at the frame's edges stay on the screen.
4. **A turn of 0 and a zoom of 1 draw as today, byte for byte.** Where `info.moved`'s turn is exactly 0 and its zoom
   exactly 1, each of the three draws what it draws today: keep the arithmetic of that case as it is (a branch on the
   map being the identity is allowed, and the reader found `drifting` needs one: `(p - c - m) + c` does not round as
   `p - m` does in float32). Check it with a copy of today's three modules kept as test files (as FX-73 kept
   `geometry-colours-before.mjs`): 24 frames of a window moving by (2, 1) a frame, each effect alone, with `info.moved`
   fed by the test as { x, y, turn: 0, zoom: 1 } (the follow's own answer is not exactly 0 and 1 on a pan, above). Every
   test in `stick.test.mjs` and `projections.test.mjs` passes with no figure changed.
5. **The new checks**, on runs made with `window.forestWindows.turnedAt` (`web/tests/followtools.mjs`), 24 frames a
   second, through a `Session` with its own follow: a turn of 0.5 degree a frame from 0 to 10 degrees over 20 frames, and
   a zoom of 1.15^(k / 20) at frame k. The truth is the run's own map, not the follow's answer.
   - (a) `projections` alone, seed 1, a profile that shows the first panel plainly (on the forest only the first panel is
     placed; its rectangle at frame 0 is clipped at the frame's bottom): on each run, frame 20's first page has its
     middle within 3 pixels of where the run's map carries the middle it was placed at, its width and height within 3
     percent of the zoom times what they were, and its `turn` within 1 degree of the run's turn. The reader found a
     break that keeps the shift alone moves the middle 15 to 30 pixels.
   - (b) `drifting` alone and `symmetrical-texture-repetition` alone, the profiles of `stick.test.mjs`: on each run,
     frame 0's change (output less input) is read bilinearly at M^-1 (q - c) + c for each pixel q of frame 20's middle
     half, M the run's map at frame 20 and c (width / 2, height / 2); that correlates with frame 20's change at 0.85 or
     more. The same window drawn as the first frame of a new run correlates at 0.6 or less. Give every figure. The reader
     measured 0.998 and 0.999 for the new modules, 0.37 to 0.54 for today's and for a fresh run. Frame 20's change is
     smaller than frame 0's because the turn and zoom count in the speed that dims it; a correlation does not mind.
   - (c) `drifting` alone on the zoom run: the longest stroke the pass finds at frame 20 is within 5 percent of the zoom
     times frame 0's (guessed). The stroke's turn has no check of its own: (b) cannot tell it from the read point's
     (0.998 either way, the reader measured); say so in the report, and show it on the sheet.
   - (d) Intensity 0 is the input unchanged on the turning run, for a profile of the three; a redraw gives the frame
     before's pixels; two runs of the same frames give the same pixels.
   - Each of (a), (b) and (c) must fail with its part taken out (the effect's turn and zoom ignored and its shift kept;
     for (c), the flow's scale left out): make each break and say what it read.
6. **The time to draw.** The median of 39 frames of `Session.frame` on the turning run, at 960 by 540, today's module and
   the new taking turns in one page, for `drifting` alone and for `symmetrical-texture-repetition` alone: the new at most
   1.1 times today's. The reader measured about 1.0.
7. **The look.** A sheet: the deliriant draft (`projections` and `drifting`) and the psilocybin draft (`drifting` and
   symmetry) at intensity 1, frames 0, 10 and 20 of the turning run and frame 20 of the zoom run, with today's modules of
   every effect this order changes above and the new below. Under 400,000 bytes. Say whether a page reads as lying on its
   wall as the wall turns, and whether the eddies' strokes turn with it.
8. **The documents.** `web/README.md`: the rows of the three effects and "Effects that stick to the scene"; `docs/TESTS.md`:
   the rows of the test files changed. `symmetrical-texture-repetition.js` exports a `movedOf` of its own (line 54) that
   shares a name with `follow.js`'s; rename it if you touch it.

## Done when

- The checks of steps 4 and 5 pass and their breaks fail them; the figures of step 5 (b) and (c) and step 6 are in the
  report.
- The sheet is committed and named in the report.
- The branch's CI passes on its last commit, or fails only in a test the report names as outside this order's files,
  with its job and line.
