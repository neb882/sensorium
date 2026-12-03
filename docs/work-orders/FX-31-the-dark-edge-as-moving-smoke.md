# FX-31: the dark edge as moving smoke (deliriant)

> **Status 2026-12-03:** written under `docs/PIPELINE.md`, "Working fast", by the deliriant and ketamine lane. Not
> read by `sn-reader`.

**Branch:** `fx-31-smoky-edge`, from `lane-deliriant-ketamine`. **For:** builder (the larger builder model at high
effort). Python and the page together.

**Why.** `dark-edge` is a still, smooth darkening. Video 4 (`docs/REFERENCES.md`, the table of the dark edge and
smoke) has thick moving smoke 0.18 to 0.30 deep at the top and both sides, that surges in and pulls back every 10.0
seconds. Reply 032 (Part A, gap 10) ranks it a missing deliriant staple. `visual-haze` already makes moving cloud
(`cloud` in `sensorium/effects/visual_haze.py`, FX-23, and `web/lib/cloud-glsl.js`): reuse it, do not write another.

## Do

1. **`dark-edge`, four new parameters,** each at its default leaving today's look and every hash on record as it is.
   - `smoke`, 0 to 1, default 0: how far the edge's inner boundary is broken up by cloud. At 1 the distance at
     which the darkening starts moves in and out by up to 0.25 of the way to the centre, by `cloud(...)` with hills
     about 0.3 of the fitted height across, and the darkening inside the band is uneven in the same way, so the
     edge reads as banks of dark smoke, not a smooth ring.
   - `drift`, 0 to 0.2 fitted heights a second, default 0.03, `steady=True`: how fast the smoke's pattern moves and
     changes shape, as `rise` moves the haze. It changes nothing while `smoke` is 0.
   - `surge`, 0 to 1, default 0: how far the smoke surges in and pulls back. At 1 the reach grows by half of itself
     at the height of each surge and comes back, smoothly (a raised cosine), once every `loop` seconds.
   - `loop`, 4 to 30 seconds, default 10: the time of one surge. Its floor of 4 seconds keeps the surge far under
     the flash limit.
   - `spare`, 0 to 1, default 0: how much the bottom of the frame is spared, so the smoke keeps to the top and the
     sides as video 4's does. At 1 the darkening fades to none along the bottom edge's middle.
   - The smoke and the surge are functions of the frame's seconds and the seed, with no memory. A still picture is
     the frame at 0 seconds. The effect takes its seed from the stream the renderer gives it, only when built (a
     profile using `dark-edge` without `smoke` keeps its hashes: check that adding a draw from the stream does not
     move them, or draw only as `visual-haze` does).
2. **The page's version** in `web/effects/dark-edge.js`, using `web/lib/cloud-glsl.js`, held to the Python within 2
   levels through `tests/profiles/edge.json` as it is and a new `tests/profiles/smoky-edge.json` (`smoke` 1, `surge`
   1, `spare` 0.7) on both pictures at three intensities and at 0, 2.5 and 5 seconds of a clip.
3. **The new test profile's hashes,** after looking at the frames.

## Checks (few)

- At `smoke`, `surge` and `spare` 0 the output is the same array as today's for both pictures; the hashes of
  `tests/golden/edge.json` and every profile using `dark-edge` do not move.
- `smoke` 1: on a flat grey, the edge's darkening differs along the boundary (the ring is not round); the centre
  keeps the input's numbers.
- `surge` 1 with `loop` 10: the mean darkness of a flat grey frame is greatest at 5 seconds and least at 0 and 10.
- `spare` 1: the bottom row's middle is the input.
- Flashing: `tests/profiles/smoky-edge.json` at intensity 1 and also with `darkness` 1, `drift` 0.2 and `loop` 4, over
  the photograph pan (`pan()` in `tests/test_visual_acuity_enhancement.py`): no block flashes more than the pan's own
  worst block plus 1, nor 2.5 a second.
- CI runs the whole suite; run the tests of what you touched and the quick ones before a commit.

## Look

`/home/user/sensorium/out/fx31/look.mp4`: 12 seconds of the pan through `tests/profiles/edge.json` beside
`tests/profiles/smoky-edge.json` at intensity 1, counted with `uv run sensorium flash`. Make the pan with `pan()` if
`out/lack/pan.mp4` is not there. Commit one JPEG under 400,000 bytes, `docs/reports/FX-31/look.jpg`: four stills
of the smoky edge at 0, 2.5, 5 and 7.5 seconds beside the still edge.

## Report

`docs/reports/FX-31.md`, short. Update the `dark-edge` rows in `docs/EFFECTS.md` and `web/README.md`, its row in
`docs/TESTS.md`, and write `web/effects.json` again with `uv run sensorium effects --json --output web/effects.json`.
No draft: the lane orchestrator makes it.
