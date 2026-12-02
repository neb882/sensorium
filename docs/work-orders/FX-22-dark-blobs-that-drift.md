# FX-22: dark blobs that bloom and drift, the lowest level of external hallucination

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `fx-22-dark-blobs`, from `ccr-3336c323-o8d9o0`. **For:** builder (the larger builder model at high effort). Python
and the page together.

**Why.** The deliriant class is defined by things that are not there (`docs/SUBSTANCES.md`), and the deliriant
draft has none. Two makers show soft black blobs that bloom in bursts and drift across the room
(`docs/exchange/032-how-the-new-references-were-made.reply.md`, Part B, video 12, effect 12.3: 5 to 8 blobs a
burst, 0.04 to 0.14 of the height across, gone in 2 to 3 seconds; and the shared-technique list, item 7). This
is the least that can be built of the Effect Index entry `external-hallucination`: its first level, fleeting
shapes. Nothing with a face or a figure is drawn, now or later, without the owner's word.

## Do

1. **`sensorium/effects/external_hallucination.py`,** name `external-hallucination`, title "Dark shapes that
   drift". Soft-edged dark blobs are multiplied into the picture in linear light.
   - `darkness`, 0 to 0.85, default 0, the strength: how much of the light a blob's middle takes away.
   - `count`, 1 to 8, default 5: blobs in a burst (the nearest whole number).
   - `size`, 0.03 to 0.15 of the fitted height, default 0.08: a blob's width. Each blob is 0.6 to 1.4 times it.
   - `every`, 2 to 30 seconds, default 8, steady: the time from one burst to the next.
   - `life`, 1 to 6 seconds, default 2.5, steady: how long a burst lasts. A blob comes in over the first fifth
     of its life and goes over the last two fifths, smoothly. It never appears in one frame: at 24 frames a
     second no blob's middle darkens by more than a tenth of `darkness` between two frames at the defaults.
   - `drift`, 0 to 0.3 of the fitted height a second, default 0.06: how fast a blob moves, each its own way.
   - `spread`, 0.1 to 1, default 0.6: how far from the burst's centre the blobs start, as a part of the fitted
     height. A burst's centre is anywhere in the frame, a new place each burst.
   A blob is not a clean disc: its edge is soft over half its radius and its outline is bent by the lattice
   (`sensorium/lattice.py`), so that it reads as a smudge of smoke. Everything is a function of the frame's
   seconds, the effect's seed and the burst's number: no memory from frame to frame, so a seek and a render
   agree. Places and sizes are parts of the fitted height (`span` in `sensorium/effects/nystagmus.py`), so two
   sizes of frame show the same blobs. A still picture is the frame at the middle of the first burst.
2. **The page's version,** held to the Python within 2 levels through the test profile on both pictures at
   three intensities and at four times of a clip.
3. **A test profile and its hashes,** after looking at the frames.
4. **A draft:** `docs/drafts/dph-datura-4.json`, which is `dph-datura-3.json` with this effect last but for the
   dark edge and the grain, `darkness` from 0 at intensity 0.3 to 0.7 at 1. A row in `docs/drafts/README.md`.

## Checks (few)

- Unchanged at its defaults, repeatable, in range: `tests/test_effects.py` finds it.
- A blob's middle is darker by `darkness` at the height of its life and the frame's far corner is untouched.
- Two sizes of frame give the same blobs (mean difference after resizing under 0.01).
- Flashing: at the top of the ranges (`darkness` 0.85, `count` 8, `size` 0.15, `every` 2, `life` 1, `drift`
  0.3) over 10 seconds of a flat grey of 0.8 and of the pan, no block flashes more than 2.5 times a second.
  If the top of a range breaks this, lower the range and say so. Break the fade-in (make a blob appear whole)
  and see this test fail.
- CI runs the whole suite; run the tests of what you touched and the quick ones before a commit.

## Look

`/home/user/sensorium/out/fx22/blobs.mp4`: the pan (`/home/user/sensorium/out/lack/pan.mp4`, played twice for
16 seconds) through `dph-datura-3.json` and `dph-datura-4.json` side by side at intensity 0.8, counted with
`uv run sensorium flash`. Give its path and count in the report and in your final message.

## Report

`docs/reports/FX-22.md`, short. Rows in `docs/EFFECTS.md`, `web/README.md`, the tests table in `CLAUDE.md`, a
`SETTINGS` entry in `tools/readme_pictures.py` and the grid made again.
