# FX-46: the window's rim is soft from its first appearance

> **Status 2026-12-04:** written and read by a reader, not started.
> **2026-12-04:** written by the main session, which missed the fault in DR-10's look. For a builder. Small.

**Branch:** `fx-46`, from the commit this order is on.

**Why.** DR-10 made the ketamine draft's window open gradually from intensity 0.2 (`docs/reports/DR-10.md`). Drawn on
the forest frame at 0.22 the window is a hard black line round the frame's edge, at 0.25 a hard black frame a few
pixels wide with square corners, and at 0.3 a wider one. It reads as a border drawn on the picture. The cause is in
`visual-disconnection`: below `distance` `GROW` (0.25) the rim's softness is `soft` times a smooth step of
`distance / GROW`, which starts flat. At the draft's `distance` of 0.0175 (intensity 0.25) the rim is `soft` times
0.014, a quarter of a hundredth of the height at the draft's `soft` of 0.18, beside a black border twice as wide.
Before DR-10 the window crossed those distances in 0.05 of the slider and nobody saw them.

A reader tried a smooth step that ends sooner (at `distance` 0.04). It works, but the whole rim then arrives within
0.1 of the slider, and the sweep marks a jump. So the rim grows in step with the border.

Every figure is a guess.

## Do

1. **The rim grows with the distance, not with its square.** In `sensorium/effects/visual_disconnection.py` and
   `web/effects/visual-disconnection.js`, the same in both and in one commit: a second constant `RIM = 0.1` and a
   function beside `grown` (`rim_grown`, `rimGrown`) that is `min(distance / RIM, 1)`. The rim's width is
   `soft * span * rim_grown(distance)`. The black border is 0.3 of `distance` of the height, so at the draft's `soft`
   the rim is six times as wide as the border until `distance` 0.1, and its set width after.
   - The roundness keeps `grown` and `GROW`. The `dim`, the `void` and the read of the shrunken picture do not use
     `grown` and do not change.
   - At `distance` 0 the effect is still off.
2. **Tests** (`tests/test_visual_disconnection.py`).
   - New: on a flat white frame of 360 by 640 at `distance` 0.05 and `soft` 0.18, count the rows of the middle column
     whose output value (as written, not in linear light) is between 0.05 and 0.95. They number at least 0.08 of the
     height. A reader's arithmetic: about 0.13 with the new law and 0.03 with the old.
   - New: on a flat frame of 192 by 256 at `distance` 0.0001 the picture is within 1 level of the input. It passes
     with the old law too. It guards intensity 0, so prove it by a break: a rim that does not shrink (`rim_grown`
     returning 1), with `PYTHONDONTWRITEBYTECODE=1` set, must fail it.
   - Two tests hold figures of the old law and fail with the new one:
     `test_the_window_grows_out_of_the_whole_frame` and `test_the_scene_changes_smoothly_with_distance`. Keep what
     each proves and set its figures from the new law, no looser than the new law needs. The report gives each
     figure before and after.
   - The page: `web/tests/visual-disconnection.test.mjs` already compares the page with the Python at `distance`
     0.01 and 0.2 ("a window still growing out of the whole frame"). It passes unchanged once both sides change, so
     no new page test.
3. **The hashes.** A reader expects two to move, both in `tests/golden/disconnection.json`: "chart, 0.25" and "scene,
   0.25" (the profile's `distance` is 0.2 there, where the rim was 0.9 of its width and is now whole). Look at the
   two frames, then `SENSORIUM_UPDATE_GOLDEN=disconnection uv run pytest -n 0 tests/test_golden.py`, in a commit
   that says why. If any other hash moves, stop and say so in the report.
4. **Words:** the two files' headers; the `soft` parameter's description in the Python ("Below a distance of 0.25
   the fade is narrower..."), and then `uv run sensorium effects --json --output web/effects.json`;
   `web/README.md` and `docs/EFFECTS.md` where each says the rim is scaled by `grown` below 0.25; `docs/TESTS.md`'s
   row for the Python test file. Do not edit a profile, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or
   `docs/LOG.md`.

Three other orders run beside this one (FX-44, WB-40, FX-45). They touch `web/effects/geometry.js`,
`web/effects/apparitions.js`, `web/effects/projections.js`, `web/lib/`, `web/app.js` and `sensorium/render.py`.
Touch none of those.

## Checks

- One strip, made by a short script kept in `out/` and not committed (`tools/sweep.mjs` shows how a profile is drawn
  through the page's API, but draws only even steps): the ketamine draft at 0.2, 0.22, 0.25, 0.3, 0.35, 0.4 and 0.5
  on `docs/images/forest.png` (640 by 360, CC0, committed) at 2 seconds. Each picture whole at 320 by 180, over its
  top left 160 by 90 pixels shown at twice their size with no smoothing. At 0.22 and 0.25 the frame's edge is a soft
  dark rim and not a hard line. Committed in `docs/reports/FX-46/` as a JPEG under 400,000 bytes.
- The same strip with `RIM` at 0.05, kept beside it for the main session to compare. The code keeps 0.1.
- `node tools/sweep.mjs ketamine-draft` before and after: both pairs of rows and their marks in the report. Before,
  it prints `no marks`, and its largest step is within 0.03 of the line for a jump, so a mark after is not a failure:
  say what it marks.
- Look at every picture you make. The report says what each shows, in plain words, and not whether it is plausible.
- The tests of the files touched, the quick tests of `CLAUDE.md`, and CI on your head.
- `docs/reports/FX-46.md`.
