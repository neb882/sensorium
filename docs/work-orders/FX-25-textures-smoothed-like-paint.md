# FX-25: textures smoothed into soft patches, like paint

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `fx-25-texture-liquidation`, from `ccr-3336c323-o8d9o0`. **For:** builder (the larger builder model at
high effort). Python and the page together.

**Why.** Reply 033 (`docs/exchange/033-the-new-drafts-beside-the-references.reply.md`, section 3, difference 3,
and section 4, difference 3) and reply 032 (videos 13 and 16) find the same thing missing from the psilocybin and
DMT drafts: the references smooth fine texture into soft, glossy patches with clean edges, as an oil-paint filter
does, where our drafts sharpen it. The Effect Index entry `texture-liquidation` is this: textures smudge and
simplify, like a painting (`docs/EFFECTS.md`, the Index's list).

## Do

1. **`sensorium/effects/texture_liquidation.py`,** name `texture-liquidation`, title "Textures smoothed like
   paint". A generalised Kuwahara filter (Papari, Petkov and Campisi, 2007): round the pixel, eight sectors, each
   with its mean and spread of colour in linear light; the result is the sectors' means, each weighted by a
   weight that falls steeply as its spread rises (Papari's weighting, its exponent set by `sharpness`). Flat parts get the mean of the whole disc; an edge keeps the side the pixel is
   on, so edges stay clean while texture inside them goes flat.
   - `amount`, 0 to 1, default 0, the strength: the mix of the filtered picture into the input, in linear light.
   - `radius`, 0.003 to 0.03 of the fitted height (`span` in `sensorium/effects/nystagmus.py`), default 0.01.
   - `sharpness`, 1 to 16, default 8: the exponent above. Higher keeps edges harder.
   The disc is read at a fixed grid of points that grows with `radius` (bilinear reads through
   `sensorium/warp.py`, mirrored at the frame's edge), the same number of points at every size, so that the page
   can draw it at 1920 by 1080 in good time and both sides compute the same thing. Choose the number; say it and
   the time per frame in the page at 1920 by 1080 in the report. Pixels the effect leaves alone (`amount` 0) keep
   the input's own numbers.
2. **The page's version,** held to the Python within 2 levels through the test profile on both pictures at three
   intensities, and on odd and thin shapes.
3. **A test profile and its hashes,** after looking at the frames.
4. **Drafts:** `docs/drafts/psilocybin-8.json` (psilocybin-7 with this effect after `drifting`, `amount` from 0
   at intensity 0.3 to 0.7 at 1, `radius` 0.01) and `docs/drafts/dmt-4.json` (dmt-3 the same way, with `amount` 0.5 at
   1). Rows in `docs/drafts/README.md`.

## Checks (few)

- Unchanged at its defaults, repeatable, in range: `tests/test_effects.py` finds it.
- A flat frame stays flat; a clean step between two flat colours stays a step (every pixel further than `radius`
  from it unchanged to within a level, and the rise from a tenth to nine tenths of the step at most a third of `radius` wide); fine noise on a grey is made flatter (its spread falls by at
  least half at `amount` 1).
- Two sizes of frame give the same picture (mean difference after resizing under 0.01).
- Flashing: at the top of the ranges, 96 frames of the photograph pan (`pan()` in
  `tests/test_visual_acuity_enhancement.py`) make no block flash more than the pan's own worst block plus 1, and
  under 2.5. A filter that picks a side can flicker where two sides are alike; break the soft weighting (pick the
  sector of least spread outright) and see this test fail.
- CI runs the whole suite; run the tests of what you touched and the quick ones before a commit.

## Look

`/home/user/sensorium/out/fx25/paint.mp4`: the pan (`/home/user/sensorium/out/lack/pan.mp4`) through
`psilocybin-7.json` and `psilocybin-8.json` side by side at intensity 0.8, counted with `uv run sensorium flash`.
Give its path and count in the report and in your final message.

## Report

`docs/reports/FX-25.md`, short. Rows in `docs/EFFECTS.md`, `web/README.md`, `docs/TESTS.md` (the tests table, which
left `CLAUDE.md` on 2026-12-02), a `SETTINGS` entry in `tools/readme_pictures.py` and the grid made again.
