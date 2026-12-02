# WB-09: the page counts flashes

> **Status 2026-12-02:** written against `sensorium/flash.py` as FL-01 built it (on `main` at b5aeff4), read by
> `sn-reader` and mended. It is sent once WB-06 (waves in the page) is merged into `lane-page`: its check of what the
> effects add uses a wave, and WB-06 and WB-07 change test helpers it may use.

**Branch:** `wb-09-flash-count-in-the-page`, from `lane-page`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether the page can count, as it draws, the flashes the project counts in a finished render, so that a guard
(WB-10) can act on them. Nothing drawn changes in this order. The plan and the orchestrator's answers are in
`docs/work-orders/WB-08-live-flash-guard-plan.md`: read it whole first.

## Files

May touch: new files `web/lib/flash.js` (the counter) and `web/lib/blocks-glsl.js` or the like (the block
luminance pass); `web/lib/render.js`, only to let a session hand back the block luminance of its input and its output for a frame when
asked (`Session.frame(image, values, info, { blocks: true })` returns its result with `blocks: { input, output }`, two
arrays of 18 times 32 numbers, rows first); `web/lib/api.js`, only for `clip(profile, { blocks: true })`, whose
`frame` then returns its `ImageData` with the same `blocks` on it; new test files and helpers in `web/tests/`; `web/README.md`; `CLAUDE.md` (the
table of what the tests prove); `docs/reports/WB-09.md`.

May not touch: `web/app.js`, any effect module, `web/lib/gpu.js` (`readFloats` is there to read a float texture),
`web/lib/profile.js`, the rest of `web/lib/api.js`,
anything under `sensorium/`, `tests/`, `tools/`, `web/profiles/`, `.github/`, `docs/PROGRESS.json`.

## Do

The reference is `sensorium/flash.py`: `block_luminance(frame, grid=(18, 32))`, `swings(series)` and
`count(luminance, fps=None, times=None)`, with the constants `GRID`, `THRESHOLD`, `DARK`, `LIMIT` and `AREA`. Read
its first lines and `tests/test_flash.py` first. Each constant is copied once, with a comment naming the Python one.

1. **Block luminance on the card.** What `block_luminance` does, for a frame's input and for its output: the relative
   luminance of each pixel in linear light (the weights `LUMINANCE` of `sensorium/colour.py`, which `COLOUR_GLSL`
   has), then each block's value the mean of that over the block's area, on a grid of 18 rows by 32 columns. A
   block covers rows `r * h / 18` to `(r + 1) * h / 18` and columns `c * w / 32` to `(c + 1) * w / 32` as real
   numbers, and a pixel partly inside counts by the part inside. A plain shrink of the sRGB picture does not match.
   The grid of 576 numbers is read back as floats. The input's grid is taken from the uploaded 8-bit picture. The output's is taken from the 8-bit result the page
   reads back (the `result` texture in `Session.frame`), which is what is shown; when every effect is off and
   `Session.frame` returns early with the processor's copy, the output's grid is the input's.
2. **The counter.** A port of `swings` to the page's script, fed one grid at a time, and of `count`'s windows with `times`, each frame's own second. `count` looks forward: its window starts at a frame
   and holds the frames whose second is before that frame's second plus 1, less a billionth. A live counter can only
   look back, so the page's window ends at the newest frame and holds the frames whose second is after the newest
   one's less 1, plus a billionth. Any run of frames inside one second lies in one window of each kind, so the worst
   figures over a whole clip are the same either way. A frame the page skipped is not counted: it was not shown. For each block it counts the swings of the output, and the swings the output made that the input did not make in the
   same direction at the same frame (what the effects added), so that WB-10 can act on the second. `swings` gives no
   direction, so the port keeps it, and a test helper in `web/tests/` gives the direction of each Python swing (it
   can follow `plain_swings` in `tests/test_flash.py`). The whole-frame figure is of the output alone (the mean of all
   its blocks, counted as one series, as `count` does); what was added has the per-block figures only.
   - A frame whose second is below the last one's (a jump back, a video played again) starts the counter again,
     for the output and for what was added.
   - A redraw (`repeat`, a slider moved while paused) is shown to the visitor, so it is counted, as a frame at the
     same second as the frame before it: `count` allows equal seconds. It gives, for the window that ends at the newest frame, the figures `count` reports, read for that window: the most flashes of any block, the
   part of the blocks over `LIMIT`, and the whole frame's flashes; for the output and for what was added.
3. Nothing is drawn differently, and nothing is shown to the visitor.

## Done when

- `npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by
  breaking the code it covers, and the report lists each break and what caught it.
- **The counter against the package:** series of block luminance made at test time by a Python helper (a flat field
  stepping between two greys at 1, 2, 4 and 6 times a second; one block alone; slow ramps that cross 0.1 without
  turning back; levels above 0.8; a fall to exactly 0.8 and to just under it; frames at uneven times, with gaps
  where frames were skipped) give, in the page's port, the same swings at the same frames as `swings`, and, as each frame comes, figures whose worst over the clip so far equals what `count(luminance,
  times=...)` gives for the frames so far (`worst_block`, `worst_share`, `whole_frame`, `over`, `over_area`).
- **The blocks against the package:** the page's grid of the input within 1e-4 of `block_luminance` of the input
  picture, and its grid of the output within 1e-4 of `block_luminance` of the bytes the page returned (not of the
  Python render, which differs by up to 2 levels; against that, within 0.005), for `chart`,
  `scene`, a frame of the disc clip, and pictures of 53 by 41, 31 by 17 (fewer pixels than blocks along one side)
  and 1920 by 1080, before and after `tests/profiles/brightness.json` at 1.
- **Added, not owned:** through `clip` with `blocks: true`, a clip whose input steps between two greys (0.2 and 0.6
  of luminance) 4 times a second, drawn through `tests/profiles/example.json` at intensity 0: the input has swings in
  every block, the output has the same swings, and no swing is added; a clip of a flat grey drawn through
  `brightness-alteration` with a wave of period 2 and its swell at period 2 has added swings, and its figures for the output equal `count` on `block_luminance` of the Python render of the same frames, allowing
  a swing to land one frame off (say how many did). The lane's reader ran the Python side: a wave of period 2 and
  depth `[[0, 0], [1, 2]]` on `stops`, with `swell` 1 and `period` 2, on a grey of 128 for 6 seconds at 24 frames a
  second, gives added swings and `worst_block` 1.0.
- **Time going back:** a clip whose seconds go back part-way starts the counter again; a redraw at the same second is
  counted.
- **No console errors.**
- Flashing: nothing new is drawn, and no clip goes to a person.

