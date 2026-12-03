# FX-30: slow blinks to black, and single jolts of the whole picture (deliriant)

> **Status 2026-12-03:** written under `docs/PIPELINE.md`, "Working fast", by the deliriant and ketamine lane. It
> touches flashing: the lane orchestrator read it against the flash rules before sending it.

**Branch:** `fx-30-blinks-and-jolts`, from `lane-deliriant-ketamine`. **For:** builder (the larger builder model at
high effort). Python and the page together.

**Why.** Reply 032 (`docs/exchange/032-how-the-new-references-were-made.reply.md`, Part A, gap 10) lists slow blinks
to black and subtle jittery shifts as deliriant staples no built effect makes. Videos 1 and 5 blink
(`docs/REFERENCES.md`: a lid closes in under half a second, stays shut, and opens; blinks 2 to 5.5 seconds apart in
video 1's alcohol state). Neither has an Effect Index entry: each takes a plain name, `index_entry = False`, and says
in `built_to` what it is built to (`CLAUDE.md`, "Effect names").

## Do

1. **`sensorium/effects/blinks.py`,** name `blinks`, title "Slow blinks". Now and then the view closes to black and
   opens again.
   - `closed`, 0 to 1, default 0, the strength: how far a blink closes. At 1 the frame is black at the shut.
   - `every`, 2 to 20 seconds, default 6: the mean time from one blink's start to the next.
   - `uneven`, 0 to 1, default 0.5: each gap is longer or shorter by up to this share, from the lattice's hash
     (`sensorium/lattice.py`) of the blink's number and the effect's seed, as `frame-rate-suppression` lays its holds.
   - `close`, 0.1 to 1 second, default 0.3: the time to close, and again to open, along a smooth step.
   - `shut`, 0 to 3 seconds, default 0.3: how long the view stays closed between.
   - `lids`, 0 to 1, default 0: at 0 the whole frame darkens evenly. At 1 lids close from the top and the bottom
     edges toward the middle row with a soft rim (about 0.05 of the height), as in video 1's deliriant state
     (`docs/REFERENCES.md`). Between, a mix.
   - **The floor.** The time from one blink's start to the next is never less than `2 * close + shut + 0.5` seconds,
     and never less than `MIN_GAP` = 1.0 second, whatever the other values: one blink is one dark swing and back, so
     no point of the picture can flash more than once a second from blinks. Write the floor as a named constant.
   - Darken in linear light. A pixel the blink does not touch keeps the input's own numbers.
   - Everything is a function of the frame's seconds and the seed, with no memory. A still picture (`context.fps` is
     None) is open and comes back as the very array. A clip's first blink is at 0 seconds, its opening half only:
     the clip opens from closed (`tests/test_effects.py` hands every frame 0 seconds and needs a change when on).
   - Do not set `flicker`: the floor keeps it under the limit, and the tests below prove it.
2. **`sensorium/effects/jolts.py`,** name `jolts`, title "Sudden jolts". Now and then the whole picture is knocked a
   small way in one direction and settles back.
   - `size`, 0 to 0.05, default 0, the strength: the knock, as a part of the frame's fitted height (`span` in
     `sensorium/effects/nystagmus.py`).
   - `every`, 2 to 20 seconds, default 5, and `uneven`, 0 to 1, default 0.5: as `blinks` lays its gaps, on its own
     hash stream, with the same kind of floor (`MIN_GAP` 1.0 second, and never less than `settle` plus 0.5).
   - `settle`, 0.1 to 1.5 seconds, default 0.5: the knock reaches its full size in one frame's worth of time or less
     and dies away as a damped swing over `settle` (one or two overshoots, each smaller).
   - Each jolt's direction is from the hash. The picture is read at the shifted points with `sensorium/warp.py`,
     mirrored at the edges. A still picture is the very array; a clip's first jolt is at 0 seconds.
3. **The page's versions** (`web/effects/blinks.js`, `web/effects/jolts.js`), held to the Python within 2 levels
   through each effect's test profile on both pictures at three intensities, and on the frames of a clip (the disc
   and the pan) each at its own seconds, across at least one whole blink and one whole jolt.
4. **Test profiles** `tests/profiles/blinks.json` and `tests/profiles/jolts.json` with their hashes, after looking at
   the frames. Keep your rows together in `web/effects/index.js`, `web/tests/ui.test.mjs`, `docs/TESTS.md`.

## Checks (few)

- Both unchanged at their defaults, repeatable and in range: `tests/test_effects.py` finds them.
- `blinks`: at `closed` 1 the shut is black (every pixel under 1/255) and a frame between blinks is the input byte
  for byte; at `lids` 1 mid-close the top row is darker than the middle row, and the middle row is the input; the
  gaps over 200 blinks of every seed 0 to 4 at `every` 2, `uneven` 1, `close` 0.1 and `shut` 0 are never under the
  floor.
- `jolts`: at the height of a knock a dot moves by `size` times the fitted height (within a pixel), and `settle` after
  the start it is back within a tenth of that.
- Flashing: each at the top of every range and at the bottom of `every` with `uneven` 1, over the photograph pan
  (`pan()` in `tests/test_visual_acuity_enhancement.py`, 288 frames at 24 a second; extend it by repeating if 12
  seconds is not enough for several blinks): no block flashes more than 3 times a second, nor more than the pan's
  own worst block plus 1. **Break the floor** (set `MIN_GAP` and the close-and-shut part to 0, with `every` allowed
  down to 0.2) with `PYTHONDONTWRITEBYTECODE=1` and see the gap test and the flash test fail; say so in the report.
- CI runs the whole suite; run the tests of what you touched and the quick ones before a commit.

## Look

`/home/user/sensorium/out/fx30/look.mp4`: 12 seconds of the pan through `tests/profiles/blinks.json` (with `lids` 1)
beside `tests/profiles/jolts.json` at intensity 1, counted with `uv run sensorium flash`. Make the pan with `pan()`
if `out/lack/pan.mp4` is not there. Commit four stills as one JPEG under 400,000 bytes,
`docs/reports/FX-30/look.jpg`: before, mid-close, shut, and at the height of a jolt.

## Report

`docs/reports/FX-30.md`, short. Rows in `docs/EFFECTS.md` (and the `dark-edge` row's "eyelids" note), `web/README.md`,
`docs/TESTS.md`, `SETTINGS` in `tools/readme_pictures.py` and the grid made again (keep it under 400,000 bytes), and
`web/effects.json` written again with `uv run sensorium effects --json --output web/effects.json`. No draft: the lane
orchestrator makes it.
