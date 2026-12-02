# FL-03: grain that stays under the flash line

> **Status 2026-12-02:** written.

**Branch:** `fl-03-grain-under-the-line`, from `main`. **Worktree:** given in the brief. **For:** builder at
high effort: it changes how a picture is computed, and it is about flashing. **Budget:** one sitting. No download.

## Decides

Whether `visual-noise` can be held under the flash line at every setting a profile can give it, and how.

The review of 2026-12-02 found that it cannot today. Verified by the orchestrator:
- **The case.** A flat grey clip, 3 seconds at 24 frames a second, through `visual-noise` at `amount` 0.3,
  `size` 0.005 and `rate` 24, counted with `sensorium.flash.measure`. The worst block makes, for seeds 0 to 3:
  - on grey 128: 4.0, 3.5, 3.5 and 3.5 flashes a second;
  - on grey 204: 4.5, 4.5, 5.5 and 4.5.

  The same figures come at 640 by 360 and 320 by 180.
- **The reviewer's further figures.**
  - On grey 204: `amount` 0.2 gives 3.0 to 4.0; `amount` 0.15 gives 1.5 to 3.5.
  - On small frames the grain cannot be smaller than a pixel. 64 by 36 gives 11 to 22, with every block over 3.
    160 by 90 gives 8.5 to 17, and 320 by 180 gives 4.0 to 8.0. At 320 by 180 the orchestrator's run of four
    seeds gave 3.5 to 5.5.
- **Why the test passed.** `tests/test_visual_noise.py` (around line 236) divides the swings of 2 seconds by 2.
  That is an average, not the worst one-second window the project's count uses. It runs one seed, one grey and
  one size.

What holds today: `sensorium render` refuses such a clip (`NAME.flashing`, status 3). What does not: `render()`
used as a library, and the page, which only softens. No shipped profile uses the grain, and
`tests/profiles/noise.json` is the only profile that does.

## Files

May touch:

- `sensorium/effects/visual_noise.py` and `tests/test_visual_noise.py`;
- `tests/profiles/noise.json` only if its values leave the new ranges, with its hashes written again after
  looking at the frames;
- `tests/golden/noise.json`;
- `web/effects.json`, by the command only;
- `docs/EFFECTS.md`: the `visual-noise` row in "Effects that can flash", and its row in "What is built";
- `CLAUDE.md`, only the "What the tests prove" row for `tests/test_visual_noise.py`;
- new `docs/reports/FL-03.md`.

Not the page's files. If the fix changes more than the parameters' ranges, stop after the Python part and say in
the report what the page's version needs. The orchestrator orders that for the page lane.

## Do

1. **Find why.** Measure the worst block's count against `amount`, `size`, `rate`, the grey level (from 0.05 to
   0.95), the frame's height (36 to 1080) and the seed (16 of them), on flat frames and on the photograph
   (`docs/images/source.png`). Use `flash.measure` on the uint8 frames `render` gives, as the command line does.
   Say what drives the count. The orchestrator's reading, unchecked:
   - the grid has 18 rows, and the grain's cell is a part of the height, so a block holds the same number of
     cells at any size until a cell is pinned at one pixel;
   - the block's mean then swings by about `amount` over the square root of that number, every pattern change.
2. **Fix it** so that the worst block makes at most 2 flashes a second, at every setting in the ranges, at every
   grey, every seed you try and every frame size from 320 by 180 up. Prefer the smallest change that does it, in
   this order:
   1. narrower ranges (`amount`, `size`, `rate`);
   2. a cap on the amount that follows the number of pixels a block of the count holds, so that small frames get
      fainter grain;
   3. something else, said and argued.

   `amount` 0 must still give the picture back unchanged. Repeatable as now.
3. **Frames under 320 by 180.** Measure them too and give the figures. If the fix holds there as well, say so. If
   not, say what the count of `render` and of the page does with them, and leave them.
4. **Mend the claims.**
   - `MAX_SIZE`'s comment and the docstring say what is measured now, and say it once. Today the comment says
     "no block reaches three" and the docstring says it has not been measured.
   - `docs/EFFECTS.md`'s row for the grain in "Effects that can flash".

## Checks

In `tests/test_visual_noise.py`:

- **The flash test counts the project's way.** It replaces the test at line 236, which averages. It uses
  `flash.measure` on uint8 frames from `render` (or the effect's output put through the same rounding), over 3
  seconds at 24 frames a second, at the top of every range:
  - greys 0.1, 0.5 and 0.8 (sRGB-encoded);
  - seeds 0 to 7;
  - frames of 320 by 180 and 640 by 360.

  The worst block is at most 2. Keep the frames few enough that the test takes under 20 seconds on one core.
- **A break shows it.** Put the old ranges or caps back: the new test must fail. Run the break with
  `PYTHONDONTWRITEBYTECODE=1`.
- `uv run pytest` passes. `noise.json`'s hashes move only if its values had to change, after you look at its
  frames.

## Report

`docs/reports/FL-03.md`, with:

- the measurements of step 1, as a table: what was varied and the worst block;
- what drives the count;
- the fix and why it, not another;
- the figures under 320 by 180;
- what the page needs, if anything;
- each break, and what failed.
