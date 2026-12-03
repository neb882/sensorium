# FX-33: sight drawn away, as if watched on a far screen (ketamine)

> **Status 2026-12-03:** written under `docs/PIPELINE.md`, "Working fast", by the deliriant and ketamine lane. Not
> read by `sn-reader`.

**Branch:** `fx-33-visual-disconnection`, from `lane-deliriant-ketamine`. **For:** builder (the larger builder model
at high effort). Python and the page together.

**Why.** `visual-disconnection` is an Effect Index entry (<https://effectindex.com/effects/visual-disconnection>,
group Hallucinatory States). `docs/EFFECTS.md` lists it for dissociatives as near-universal: sight feels distant,
as if watched on a screen, and at high levels a dark void replaces it. The felt distance is not a picture, and the
void's structures are out of scope; what a picture can show is the view drawn back into a smaller window with dark
round it. The ketamine end of video 1 is a dark tunnel nested toward the centre (`docs/REFERENCES.md`, the table of
the four states). Read the entry yourself (a fact-finder's fetch is fine) and describe it in our own words; do not
copy its text. Say in the effect's head which part of the entry it shows and which it cannot.

## Do

1. **`sensorium/effects/visual_disconnection.py`,** name `visual-disconnection`, title "Sight far away". The whole
   picture shrinks toward the middle of the frame, as if seen on a screen further off, and what it leaves is a void.
   - `distance`, 0 to 1, default 0, the strength: the picture's size is `1 - 0.6 * distance` of the frame's, about the
     centre. At 1 it is 0.4 of the frame across.
   - `void`, 0 to 0.5, default 0: the void's grey, sRGB-encoded (0 is black).
   - `soft`, 0 to 0.2, default 0.03: the shrunken window's rim fades into the void over this part of the fitted height
     (`span` in `sensorium/effects/nystagmus.py`).
   - `round`, 0 to 1, default 0: the window's shape, from the frame's own rectangle at 0 to an ellipse inscribed in
     it at 1 (a tunnel's mouth), with the corners rounded between.
   - `dim`, 0 to 1, default 0: the far picture loses this share of its contrast toward its mean grey, in linear light,
     scaled by `distance` (a far screen is flatter).
   - The picture is read at the scaled points with `sensorium/warp.py` in linear light (area-averaged or blurred
     enough that a shrink to 0.4 does not alias: a still of the chart shows no moiré). It holds no state. At
     `distance` 0 it returns the very array. A profile's waves can make it breathe.
2. **The page's version,** `web/effects/visual-disconnection.js`, held to the Python within 2 levels through its test
   profile on both pictures at three intensities and on two odd shapes.
3. **Test profile** `tests/profiles/disconnection.json` and its hashes, after looking at the frames. Keep your rows
   together in `web/effects/index.js`, `web/tests/ui.test.mjs`, `docs/TESTS.md`.

## Checks (few)

- Unchanged at its defaults, repeatable and in range: `tests/test_effects.py` finds it.
- At `distance` 1, `soft` 0 and `round` 0: a dot at the frame's corner appears at 0.4 of the way from the centre to
  the corner (within a pixel); a pixel outside the window is the void's grey; the centre pixel is the input's centre.
- `round` 1: a pixel just inside the window's rectangle corner is void, and one on the ellipse's axis is picture.
- `dim` 1 at `distance` 1 on the chart: the spread of the window's light is smaller than at `dim` 0.
- Flashing: at the top of every range with a wave of period 2 seconds swinging `distance` from 0 to 1, over the
  photograph pan (`pan()` in `tests/test_visual_acuity_enhancement.py`): no block flashes more than the pan's own
  worst block plus 1, nor 2.5 a second. Report the count it gives; if the swing passes the bound, say so and stop
  rather than loosen it.
- CI runs the whole suite; run the tests of what you touched and the quick ones before a commit.

## Look

`/home/user/sensorium/out/fx33/look.mp4`: 12 seconds of the pan through `tests/profiles/disconnection.json` at
intensity 1, beside the pan, counted with `uv run sensorium flash`. Commit one JPEG under 400,000 bytes,
`docs/reports/FX-33/look.jpg`: the chart and the scene at intensities 0, 0.5 and 1.

## Report

`docs/reports/FX-33.md`, short. Rows in `docs/EFFECTS.md`, `web/README.md`, `docs/TESTS.md`, `SETTINGS` in
`tools/readme_pictures.py` and the grid made again (under 400,000 bytes), and `web/effects.json` written again
with `uv run sensorium effects --json --output web/effects.json`. No draft: the lane orchestrator makes it.
