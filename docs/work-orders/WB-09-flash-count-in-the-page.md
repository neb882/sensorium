# WB-09: the page counts flashes

> **Status 2026-12-02:** written, waiting. It is not sent before the orchestrator's order FL-01 (the flash count
> inside `sensorium`) is on `main` and the orchestrator has said so. Before it is sent its references to FL-01's
> functions are checked against what FL-01 built, and `sn-reader` reads it.

**Branch:** `wb-09-flash-count-in-the-page`, from `lane-page`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether the page can count, as it draws, the flashes the project counts in a finished render, so that a guard
(WB-10) can act on them. Nothing drawn changes in this order. The plan and the orchestrator's answers are in
`docs/work-orders/WB-08-live-flash-guard-plan.md`: read it whole first.

## Files

May touch: new files `web/lib/flash.js` (the counter) and `web/lib/blocks-glsl.js` or the like (the block
luminance pass); `web/lib/render.js`, only to let a session hand back the block luminance of its input and its
output for a frame when asked; new test files and helpers in `web/tests/`; `web/README.md`; `CLAUDE.md` (the
table of what the tests prove); `docs/reports/WB-09.md`.

May not touch: `web/app.js`, any effect module, `web/lib/gpu.js`, `web/lib/profile.js`, `web/lib/api.js`
(beyond what a test needs to reach the counter, which goes through a new export, not a change to what exists),
anything under `sensorium/`, `tests/`, `tools/`, `web/profiles/`, `.github/`, `docs/PROGRESS.json`.

## Do

1. **Block luminance on the card.** A pass that averages relative luminance (linear light, the weights of
   `COLOUR_GLSL`'s `LUMINANCE`) over a fixed grid of blocks, the grid FL-01's function uses, for a frame's input
   and for its output, and reads the grid back as floats. Held to FL-01's block luminance of the same frame within
   0.002.
2. **The counter.** A port of FL-01's swing counting to the page's script, fed one grid at a time with the frame's
   own seconds: a swing is a rise or fall of at least 0.1 whose darker end is under 0.8, two opposite swings make
   one flash, and the count is of the last second in the frames' own time, not in frames. It counts, for each
   block, the swings of the output and those the input made in the same direction at the same frame, so that WB-10
   can tell what the effects added. A frame skipped by the page is not counted: it was not shown.
3. Nothing is drawn differently, and nothing is shown to the visitor.

## Done when

- `npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by
  breaking the code it covers.
- **The counter against the package:** synthetic block luminance made at test time by a Python helper (a flat
  field stepping between two greys at 1, 2, 4 and 6 times a second; one block alone; slow ramps that cross 0.1
  without turning back; levels above 0.8; frames at uneven times) gives the same swings at the same frames and the
  same count for each one-second window as FL-01's function.
- **The blocks against the package:** the page's block luminance of `chart`, `scene` and a frame of the disc clip,
  before and after `tests/profiles/brightness.json` at 1, within 0.002 of FL-01's.
- **Added, not owned:** a clip whose input steps between two greys 4 times a second, drawn through no effect, has
  no added swing in any block; the same clip of a flat grey drawn through `brightness-alteration` with a wave of
  period 2 and its swell at period 2 has added swings, as many as FL-01 counts in the Python render of it.
- **No console errors.**

## Report

`docs/reports/WB-09.md`, on the order's branch, in the builder's fixed form and with the full tables.
