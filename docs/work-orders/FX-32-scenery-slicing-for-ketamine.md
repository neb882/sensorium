# FX-32: the view cut into slices that slide apart (ketamine)

> **Status 2026-12-03:** written under `docs/PIPELINE.md`, "Working fast", by the deliriant and ketamine lane. It
> touches flashing (a reset moves every slice edge at once): the lane orchestrator read it against the flash rules
> before sending it.

**Branch:** `fx-32-scenery-slicing`, from `lane-deliriant-ketamine`. **For:** builder (the larger builder model at
high effort). Python and the page together.

**Why.** `scenery-slicing` is an Effect Index entry (<https://effectindex.com/effects/scenery-slicing>, group
Distortions). `docs/EFFECTS.md` lists it for dissociatives: the view splits into clean slices that drift apart and
reset. Reply 032 (`docs/exchange/032-how-the-new-references-were-made.reply.md`, Part A, gap 9, and video 13) saw it
in one maker's ketamine state: 6 to 10 crisp horizontal strips 0.08 to 0.15 of the height tall slide sideways 0.03
to 0.06 of the height against their neighbours. Read the entry yourself (a fact-finder's fetch is fine) and describe
it in our own words; do not copy its text.

## Do

1. **`sensorium/effects/scenery_slicing.py`,** name `scenery-slicing`, title "Scenery slices". The frame is cut by
   parallel straight lines into slices, and each slice slides along the cut by its own amount; the slices drift
   apart slowly and then come back together, and the next time they are cut in other places.
   - `shift`, 0 to 0.1, default 0, the strength: the largest slide of a slice, as a part of the fitted height
     (`span` in `sensorium/effects/nystagmus.py`). Each slice's share of it, from -1 to 1, is from the lattice's hash
     (`sensorium/lattice.py`) of the slice's number, the cycle's number and the effect's seed.
   - `slices`, 2 to 20, default 8: how many slices across the frame. `uneven`, 0 to 1, default 0.5: the cuts move
     from even spacing by up to half a slice, from the hash.
   - `angle`, 0 to 180 degrees, default 0: the cuts' direction. At 0 the cuts are level and the slices slide sideways,
     as in video 13.
   - `cycle`, 2 to 20 seconds, default 6, `steady=True`: one drift apart and back. The slide follows a smooth rise and
     fall (a raised cosine) over the cycle, so it is 0 at each cycle's start and end; only then do the cuts move to
     their new places. No slice ever snaps. The floor of 2 seconds keeps each point under one swing a second.
   - `lag`, 0 to 0.5 seconds, default 0: each slice also shows the picture from up to this long ago, its own delay
     from the hash, so slices lag against each other in time. It keeps past frames as memory for one render, as
     `tracers` does (`sensorium/effects/tracers.py`): a time that goes back or a jump of more than a second starts
     again; a still picture is the frame at 0 seconds with no lag. All of it is a function of the frames' seconds,
     never their count.
   - The picture is read at the slid points with `sensorium/warp.py`, mirrored at the edges. The cuts are crisp (the
     Index's "clean slices"), antialiased to one pixel. At `shift` 0 and `lag` 0 it returns the very array.
   - A still picture (`context.fps` is None) is the frame at the height of the first cycle, so it shows the slices.
2. **The page's version,** `web/effects/scenery-slicing.js`, held to the Python within 2 levels through its test
   profile on both pictures at three intensities, and through the frames of the disc clip at their own seconds with
   `lag` 0.25 (as the page's tracers and stutter tests do).
3. **Test profile** `tests/profiles/slices.json` and its hashes, after looking at the frames. Keep your rows together
   in `web/effects/index.js`, `web/tests/ui.test.mjs`, `docs/TESTS.md`.

## Checks (few)

- Unchanged at its defaults, repeatable and in range: `tests/test_effects.py` finds it.
- On the chart at the height of a cycle with `angle` 0 and `uneven` 0: every row inside a slice is the input's row
  moved sideways by that slice's slide (within a pixel), and at least two slices slide by different amounts; at
  `angle` 90 columns move up and down instead.
- At a cycle's start and end the frame is the input; at its middle it differs.
- `lag` 0.25 on the disc at 24 frames a second: some slice shows an earlier frame than its neighbour; a time that goes
  back starts again.
- Flashing: at the top of every range with `cycle` 2, over the photograph pan (`pan()` in
  `tests/test_visual_acuity_enhancement.py`): no block flashes more than the pan's own worst block plus 1, nor 2.5 a
  second. Break the smooth return (make the slide snap to 0 at the cycle's middle) with
  `PYTHONDONTWRITEBYTECODE=1` and see a test fail; say so in the report.
- CI runs the whole suite; run the tests of what you touched and the quick ones before a commit.

## Look

`/home/user/sensorium/out/fx32/look.mp4`: 12 seconds of the pan through `tests/profiles/slices.json` at intensity 1,
beside the pan itself, counted with `uv run sensorium flash`. Make the pan with `pan()` if `out/lack/pan.mp4` is not
there. Commit one JPEG under 400,000 bytes, `docs/reports/FX-32/look.jpg`: four stills across one cycle.

## Report

`docs/reports/FX-32.md`, short. Rows in `docs/EFFECTS.md`, `web/README.md`, `docs/TESTS.md`, `SETTINGS` in
`tools/readme_pictures.py` and the grid made again (under 400,000 bytes), and `web/effects.json` written again
with `uv run sensorium effects --json --output web/effects.json`. No draft: the lane orchestrator makes it.
