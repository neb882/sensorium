# FX-46: the window's rim is soft from its first appearance

> **Status 2026-12-04:** round 1 built on `fx-46` (`docs/reports/FX-46.md`). Round 2, below, is with its builder.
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

## Round 2: a window's corner is at least as round as its rim is wide

> **2026-12-04:** written by the main session from round 1's report. For the same builder, on the same branch.

**Why.** Round 1's strip shows a hard diagonal seam across the rim at the window's corners from 0.25 to 0.4. The
builder found the cause (`docs/reports/FX-46.md`, "The corner seam"): `inside` is not one distance. It breaks along
three places, and each is hidden only while the rim is narrower than the corner is round:

- the diagonal inside the window where the nearer edge changes from a side to the top. Depth jumps there by the
  frame's proportions;
- the middle of a corner's round part, where the depth depends on the direction it is reached from;
- the band beside a corner, where the side edge is taken for the nearer although the top is nearer in pixels.

Every one of them lies at least `roundness` times the window's smaller half-size inside the edge, in pixels. So if
that is no less than the rim's width plus the half pixel of `window`, every pixel on either side of a break is shown
whole, and no break can be seen. The old law kept this by growing the rim and the roundness together. Round 1's rim
grows sooner than the roundness.

Choosing the nearer edge in pixels, the builder's trial, leaves a mitre and ticks, as its strip shows. It is not
taken.

### Do

1. **The rule,** the same in the Python and the page and in one commit. With `fade = soft * span * rim_grown(distance)`
   and `ax`, `ay` the window's half-sizes in pixels as `inside` has them (`s * width / 2`, `s * height / 2`):

   ```
   least = min((fade + 0.5) / min(ax, ay), 1) if fade > 0 else 0
   roundness = max(round * grown(distance), least)
   ```

   `inside` and the shader are handed that roundness. `inside`, `window` and the shader's own arithmetic do not
   change. With `soft` 0 nothing changes. A function beside `rim_grown` holds it (`least_round`, `leastRound`), worked
   out in 64-bit numbers on both sides.
2. **What it does to the picture:** a rim's inner edge is a rectangle with square corners, its outer edge has corners
   rounded by the rim's own width, and between them the fade has no line in it. A profile whose `round` is already
   larger is drawn as before.
3. **A test that fails without it** (`tests/test_visual_disconnection.py`): a flat white frame of 360 by 640 with a
   black void, `distance` 0.05, `soft` 0.18, `round` 0, `dim` 0. Decode the output to linear light: on this frame it
   is the share shown. Take the largest difference between two neighbouring pixels, across or down. The report gives
   it with the rule and without. The test holds it under a figure between the two, no looser than the rule needs.
   The same at `distance` 0.3 with `round` 0.2. The main session tried the rule on round 1's code: the largest
   step is 0.0565 with the rule and 0.493 without at `distance` 0.05, and 0.0288 against 0.485 at 0.3. The rim's own
   steepest step is `1.5 / (fade + 1)`, 0.045 and 0.023 there. At 720 by 1280, 1080 by 1920 and 640 by 360 upright
   the step with the rule is about 1.25 times the rim's own as well, at seven pairs of `distance` and `round`.
4. **The page's test** (`web/tests/visual-disconnection.test.mjs`): add the ketamine draft's own case to the
   comparisons with the Python, `distance` 0.035, `soft` 0.18, `round` 0.25 (the draft at about 0.3), within the
   level the file's other cases hold.
5. **Hashes.** By the main session's arithmetic no hash moves beyond round 1's two:
   `tests/profiles/disconnection.json` at 0.25, 0.5 and 1 has a roundness of 0.54 to 0.6 against a least of 0.14 to
   0.23. If round 1's two move again, or any other, stop and say so in the report.
6. **The rating set's parity picture** moves with the Python. Write it once, after this round, with the tool that
   wrote it, and say in the report which files of `web/rate/` changed and by how much.
7. **Words:** the two headers, `round`'s and `soft`'s descriptions (then `web/effects.json` written again),
   `web/README.md`, `docs/EFFECTS.md`, `docs/TESTS.md`.

### Checks

- Round 1's strip drawn again (`strip-rim-0.1.jpg` replaced), with the corner crops. No seam, mitre or tick at any
  of the seven intensities. `strip-rim-0.05.jpg` and `strip-rim-0.1-corner-in-pixels.jpg` are deleted: the report
  keeps what they showed in words.
- One more strip of the same seven intensities at 1280 by 720 (the forest picture drawn larger in the page's canvas
  first), each corner crop 160 by 90 pixels at twice its size: the rim is as soft there.
- `node tools/sweep.mjs ketamine-draft` again, its rows and marks in the report.
- The report gains a section for round 2. Look at every picture, and say what each shows in plain words.
- The tests of the files touched, the quick tests of `CLAUDE.md`, and CI on your head, the whole run.

