# FX-08: visual noise

> **Status 2026-12-01:** done and merged. Report: `docs/reports/FX-08.md`. After the merge the orchestrator
> capped `size` at 0.005, because the order's 0.02 flashed, and gave the time step a small allowance.

**Branch:** `fx-08-visual-noise`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one sitting. No download.

## Decides

Whether the deliriant profile has its grain. Reference video 5 shows grain like television static through its
deliriant scenes, and video 1's deliriant state ends in a field of grey grain (`docs/REFERENCES.md`). The
Effect Index names it only as the first level of its geometry entry, so the effect takes a plain name
(`CLAUDE.md`, "Effect names follow the Effect Index").

The grain is made from whole-number arithmetic alone, so that the page can later draw the very same grain in
a shader.

## Files

May touch: a new `sensorium/effects/visual_noise.py`, a new `tests/test_visual_noise.py`, a new
`tests/profiles/noise.json`, a new `tests/golden/noise.json`, `docs/reports/FX-08.md` and
`docs/reports/FX-08/`.

May not touch: anything else. If the effect needs a change to `sensorium/effects/__init__.py`,
`sensorium/render.py`, `sensorium/warp.py` or `sensorium/colour.py`, stop and report. The orchestrator adds the
effect to `docs/EFFECTS.md` at the merge.

## Do

The effect is `visual-noise`. Set `index_entry = False` and `built_to = "https://effectindex.com/effects/geometry
(its first level, visual noise) and docs/REFERENCES.md, videos 1 and 5"`. In this project's words: fine grain
lies over the whole view and changes all the time, like the static of an untuned television, faint at first.

1. Follow `docs/EFFECTS.md`, "How to add an effect". `tests/test_effects.py` shows what `index_entry = False`
   asks for. `sensorium/effects/tracers.py` shows an effect that uses time.
2. **The hash.** One function turns five whole numbers into one 32-bit number. All arithmetic is on unsigned
   32-bit numbers and wraps round (use `np.uint32` arrays and silence the overflow warning):

   ```
   h = cx * 0x9E3779B1  ^  cy * 0x85EBCA77  ^  n * 0xC2B2AE3D  ^  seed * 0x27D4EB2F  ^  k * 0x165667B1
   h ^= h >> 16;  h *= 0x7FEB352D;  h ^= h >> 15;  h *= 0x846CA68B;  h ^= h >> 16
   ```

   `u(cx, cy, n, seed, k) = h / 2**32`, a number from 0 up to but not reaching 1.
3. **A grain value** for a cell is `(u(.., k) + u(.., k + 1) + u(.., k + 2) + u(.., k + 3) - 2) * sqrt(3)`. It
   has a mean of 0 and a spread (standard deviation) of 1. The grey grain uses `k` = 0. The grain of the red,
   green and blue channel uses `k` = 4, 8 and 12.
4. **Cells.** `cell = max(1, round(size * height))` pixels. A pixel at `(x, y)` is in cell
   `(x // cell, y // cell)`. Every pixel of a cell has the same grain.
5. **Time.** `n = floor(info.seconds * rate)`. The grain is the same for every frame with the same `n`. A
   still has `n` = 0.
6. **The seed** is one whole number from 0 to below 2**31, drawn once from `context.rng` when the effect is
   made.
7. **The picture.** For each channel, `grain = (1 - colour) * grey + colour * own`, and
   `output = frame + amount * grain`, on the sRGB-encoded values, held to 0 to 1.
8. Parameters:
   - `amount`, strength, 0 to 0.3, default 0: the spread of the grain, in sRGB-encoded units.
   - `size`, character, 0.001 to 0.02, default 0.004: the width of one grain as a fraction of the frame's
     height. It is never under one pixel.
   - `rate`, character, 1 to 60, default 24: how many new grain patterns there are each second.
   - `colour`, character, 0 to 1, default 0: at 0 the grain is grey. At 1 each of red, green and blue has
     grain of its own.
9. With `amount` at 0 the frame comes back unchanged, as the input itself.
10. `flicker` stays False. Say in the module's first lines that the grain changes many times a second, that its
    grains are small so that no large part of the picture brightens and darkens together, and that whether
    it stays within the limit on flashing has not been measured.
11. Grain that is stronger in dark areas, and grain that drifts or swarms, are not built: say so there too.
12. Add `tests/profiles/noise.json`, class `test`, with `amount` from 0 at intensity 0 to 0.2 at 1.

## Measure

- Seconds for one 1920 by 1080 frame at `amount` 0.1.
- On a flat grey frame of 0.5, 1920 by 1080, at `amount` 0.3, `size` 0.02 and `rate` 24, over 48 frames at 24
  frames a second: the largest change from one frame to the next in the mean relative luminance of any block
  of a 32 by 18 grid. Use `sensorium.colour` for the luminance.

## Done when

- `uv run pytest` passes, with these tests in `tests/test_visual_noise.py`, each checked by breaking the code
  it covers, with `PYTHONDONTWRITEBYTECODE=1` set:
  - **The hash is pinned.** For these five inputs the 32-bit number is held as a literal in the test, worked
    out by you by hand-running the steps of 2 in plain Python whole numbers with `& 0xFFFFFFFF` (not with the
    effect's own code): `(0, 0, 0, 0, 0)`, `(1, 0, 0, 0, 0)`, `(0, 1, 0, 0, 0)`, `(3, 5, 7, 11, 13)` and
    `(1000, 2000, 300, 123456789, 15)`. The effect's hash gives the same five numbers.
  - On a flat grey frame of 0.5 at 256 by 192 with `size` at one pixel: the mean of `output - 0.5` is within
    0.003 of 0 and its spread is within 3 percent of `amount`, for `amount` 0.05 and 0.15.
  - Every pixel of a cell has the same grain, and the grain of neighbouring cells is unrelated (their
    correlation over the frame is under 0.05), for a `size` worth 4 pixels.
  - At 48 frames a second and `rate` 24, frames 0 and 1 have the same grain and frames 0 and 2 do not. At
    `rate` 12, frames 0 to 3 have the same grain.
  - With `colour` 0 the three channels of a grey frame stay equal. With `colour` 1 the grain of any two
    channels is unrelated (correlation under 0.05).
  - Two effects made with the same seed give the same grain, and with another seed a different one.
  - On a flat grey frame, the spread at 256 by 192 and at 512 by 384 with the same `size` of 0.02 agrees to
    within 5 percent, and a grain is twice as many pixels wide at the larger size.
- `tests/golden/noise.json`, written with `SENSORIUM_UPDATE_GOLDEN=noise uv run pytest tests/test_golden.py`.
  `git status` shows no other file under `tests/golden/` changed.
- For the look check, save under `docs/reports/FX-08/`: `chart` and `scene` as input and at `amount` 0.05, 0.1
  and 0.2, and the `scene` at 0.1 with `size` 0.02 and with `colour` 1, each as its own PNG and as one
  side-by-side per picture, enlarged 2 times without smoothing so that the grain can be seen.

## Report

`docs/reports/FX-08.md`, on the order's branch. A table of each check with its command and last lines of
output, both measurements, the CI run's result and head commit, and the frames by path with what each shows.
Verified and not verified are kept apart. Do not say whether the result is plausible.
