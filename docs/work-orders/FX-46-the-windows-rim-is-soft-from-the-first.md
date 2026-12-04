# FX-46: the window's rim is soft from its first appearance

> **Status 2026-12-04:** written, not started.
> **2026-12-04:** written by the main session, which missed the fault in DR-10's look. For a builder. Small.

**Branch:** `fx-46`, from the commit this order is on.

**Why.** DR-10 made the ketamine draft's window open gradually from intensity 0.2 (`docs/reports/DR-10.md`). Drawn on
the forest frame at 0.22 the window is a hard black line round the frame's edge, at 0.25 a hard black frame a few
pixels wide with square corners, and at 0.3 a wider one. It reads as a border drawn on the picture. The cause is in
`visual-disconnection`: below `distance` `GROW` (0.25) the rim's softness is `soft` times a smooth step of
`distance / GROW`, so at the draft's `distance` of 0.0175 (intensity 0.25) the rim is `soft` times 0.014, a quarter of
a hundredth of the height at the draft's `soft` of 0.18. Before DR-10 the window crossed those distances in 0.05 of
the slider and nobody saw them.

Every figure is a guess.

## Do

1. **The rim grows sooner than the shape.** In `sensorium/effects/visual_disconnection.py` and
   `web/effects/visual-disconnection.js`, the same in both: a second constant `RIM = 0.04` and a function beside
   `grown` (`rim_grown`, `rimGrown`), the smooth step of `distance / RIM` held to 1. The rim's width is
   `soft * span * rim_grown(distance)`. The roundness keeps `grown` and `GROW`. Nothing else changes: at `distance` 0
   the effect is still off, and above `GROW` every picture is what it is today.
2. **Tests.**
   - Python (`tests/test_visual_disconnection.py`): on a flat white frame at `distance` 0.02 and `soft` 0.18, the
     rows of the middle column whose light is between 5 and 95 percent of white number at least 0.04 of the height.
     It fails with the old law.
   - Python: at `distance` 0.0001 the frame is within a level of the input. It guards intensity 0: break the code it
     covers (a rim that does not shrink to nothing), with `PYTHONDONTWRITEBYTECODE=1` set, and see it fail.
   - Page (`web/tests/visual-disconnection.test.mjs`): the page's picture at a `distance` under `RIM` and at one
     between `RIM` and `GROW` is the Python's, as the file's other tests compare the two.
3. **The hashes.** `SENSORIUM_UPDATE_GOLDEN=NAME uv run pytest -n 0 tests/test_golden.py` for each profile whose hash
   moves, after you have looked at its frames, and the commit says why they moved: the rim is wider below `distance`
   0.25. A hash of a profile that never has a `distance` under 0.25 must not move: say in the report which moved.
4. **Words:** the two files' headers, `docs/EFFECTS.md` where it describes the window, and `docs/TESTS.md`'s rows. Do
   not edit a profile, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`.

Three other orders run beside this one (FX-44, WB-40, FX-45). They touch `web/effects/geometry.js`,
`web/effects/apparitions.js`, `web/effects/projections.js`, `web/lib/`, `web/app.js` and `sensorium/render.py`.
Touch none of those.

## Checks

- One strip: the ketamine draft through the page at 0.2, 0.22, 0.25, 0.3, 0.35, 0.4 and 0.5 on
  `docs/images/forest.png` (CC0, committed) at 2 seconds, each picture whole over a crop of its top left corner at
  full size. `node tools/sweep.mjs` shows how a profile is drawn through the page's API. At 0.22 and 0.25 the frame's
  edge is a soft dark rim and not a hard line. Committed in `docs/reports/FX-46/` as a JPEG under 400,000 bytes.
- The same strip with `RIM` at 0.08, kept beside it for the main session to compare. The code keeps 0.04.
- `node tools/sweep.mjs ketamine-draft` prints `no marks`, and its two rows go in the report.
- Look at every picture you make. The report says what each shows, in plain words, and not whether it is plausible.
- The tests of the files touched, the quick tests of `CLAUDE.md`, and CI on your head.
- `docs/reports/FX-46.md`.
