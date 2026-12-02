# FX-24: where the washes and the ridges sit, and a steady march of hue

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `fx-24-washes-and-ridges`, from `ccr-3336c323-o8d9o0`. **For:** builder (the larger builder model at
high effort). Python and the page together.

**Why.** The second model watched `docs/drafts/lsd-5.json` beside reference videos 8 and 14 (reply 033 on the
branch `exchange`, `docs/exchange/033-the-new-drafts-beside-the-references.reply.md`, section 1) and named two
faults in the effects built today:

- `colour-shifting`'s `tint` is weighted by a pixel's luminance, so bright pale sky gets the strongest washes, as
  round pastel spots. Video 8 does the opposite: the sky keeps its colour and the washes lie on mid-tone stone
  and earth.
- `environmental-patterning` draws ridges wherever the smoothed lightness slopes, so the ramp across a dark
  treeline against bright sky puts bands of ridges in empty sky. Video 8's ridges sit inside textured surfaces
  (each stone of a wall), not in smooth sky or cloud.

It also measured a steady turn of every hue round the loop in video 14, about 9.2 degrees a second, which
`colour-shifting` cannot make.

## Do

1. **`colour-shifting`, `tint` off the highlights.** The tint's weight is multiplied by a roll-off of the
   pixel's encoded luminance (its luminance in linear light, encoded as sRGB): 1 up to 0.6, falling by a smooth
   step to 0 at 0.85. Mid-tones keep their washes, and pale sky and white get none. This changes the pixels of
   every profile with `tint` above 0: write their hashes again after looking at the frames.
2. **`colour-shifting`, `march`:** a new strength parameter, 0 to 30 degrees a second, default 0, steady: every
   pixel's turn gains `march` times the frame's seconds, in degrees, on top of `amount`'s turn. A still picture
   is the frame at 0 seconds, so `march` does not change it. It keeps every pixel's light, as the turn does.
3. **`environmental-patterning`, `texture`:** a new character parameter, 0 to 1, default 0 (today's pixels bit
   for bit). The ridges are multiplied by `(1 - texture) + texture * fine`, where `fine` is 0 to 1 and says how
   much fine texture the place has: the spread of the cube-root lightness about its own blur at a quarter of
   `radius`, blurred at `radius`, through a smooth step. Choose the step's ends so that the photograph's moss
   and path keep most of their ridges and its smooth parts (and a flat or smoothly graded frame) get none; give
   the figures in the module.
4. **`environmental-patterning`, `ceiling`:** a new character parameter, 0.6 to 1, default 1 (today's pixels bit
   for bit): ridges fade out by a smooth step over the 0.1 of cube-root lightness above `ceiling`, so the
   brightest parts of a frame get none.
5. **The page's versions** of all four, held to the Python within 2 levels as `web/tests/colour-shifting.test.mjs`
   and `web/tests/patterning.test.mjs` hold the effects today, with the new parameters at a value above their
   defaults and `march` at two times of a clip.

## Checks (few)

- `march` 0, `texture` 0 and `ceiling` 1 give the pixels the effects give today (the tint's roll-off is the one
  intended change).
- With `tint` 1 and `amount` 0, a flat frame of encoded grey 0.9 is unchanged and one of 0.45 is washed.
- `march` keeps every pixel's light (to 1e-6), turns a strong red by `march` times the seconds (within a degree),
  and does not flash: luminance is kept, so a test of the light is enough.
- `texture` 1 leaves a smooth ramp and a flat frame with no ridges, and keeps at least half of the ridges'
  strength on the photograph's moss (say where).
- `uv run pytest` for what you touched and the quick tests; CI runs the rest.

## Look

A sheet: `docs/images/source.png` through `docs/drafts/lsd-5.json` at 1, and through the same with `texture` 1,
`ceiling` 0.8 on patterning and the new roll-off, side by side. Also the test picture `scene` (it has sky).
Give the sheet's path.

## Report

`docs/reports/FX-24.md`, short. The parameters' rows in `docs/EFFECTS.md`, `web/README.md`, and the tests table in
`CLAUDE.md`.
